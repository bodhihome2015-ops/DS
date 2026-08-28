import { env } from "cloudflare:workers";
import type { ProjectAccessLevel, TeamRole } from "./collaboration";

type AuthenticatedIdentity = {
  userId: string;
  email: string;
  displayName: string;
};

type MembershipRow = {
  id: string;
  user_id: string | null;
  email: string;
  display_name: string;
  role: TeamRole;
  status: "active" | "disabled";
};

type ProjectAccessRow = {
  project_key: string;
  access_level: ProjectAccessLevel;
};

export type AccessAction = "read" | "create" | "upload" | "update" | "delete" | "manage";

export type AccessPrincipal = {
  memberId: string;
  userId: string;
  email: string;
  displayName: string;
  role: TeamRole;
  projects: ProjectAccessRow[];
};

export class AccessError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "AccessError";
    this.status = status;
  }
}

const CREATE_MEMBERS_TABLE = `
  CREATE TABLE IF NOT EXISTS collaboration_members (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT UNIQUE,
    email TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'viewer',
    status TEXT NOT NULL DEFAULT 'active',
    created_by_user_id TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`;

const CREATE_PROJECT_ACCESS_TABLE = `
  CREATE TABLE IF NOT EXISTS project_access (
    id TEXT PRIMARY KEY NOT NULL,
    member_id TEXT NOT NULL,
    project_key TEXT NOT NULL,
    access_level TEXT NOT NULL DEFAULT 'viewer',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`;

const CREATE_PROJECT_ACCESS_INDEX = `
  CREATE UNIQUE INDEX IF NOT EXISTS idx_project_access_member_project
  ON project_access (member_id, project_key)
`;

const CREATE_PROJECT_LOOKUP_INDEX = `
  CREATE INDEX IF NOT EXISTS idx_project_access_project
  ON project_access (project_key, access_level)
`;

let accessSchemaReady: Promise<void> | undefined;

export function getDatabase(): D1Database {
  const database = (env as typeof env & { DB?: D1Database }).DB;
  if (!database) throw new Error("D1 binding `DB` is unavailable");
  return database;
}

export async function ensureAccessSchema(database = getDatabase()): Promise<void> {
  if (!accessSchemaReady) {
    accessSchemaReady = database
      .batch([
        database.prepare(CREATE_MEMBERS_TABLE),
        database.prepare(CREATE_PROJECT_ACCESS_TABLE),
        database.prepare(CREATE_PROJECT_ACCESS_INDEX),
        database.prepare(CREATE_PROJECT_LOOKUP_INDEX),
      ])
      .then(async () => {
        await database.prepare("PRAGMA optimize").run();
      })
      .catch((error) => {
        accessSchemaReady = undefined;
        throw error;
      });
  }
  await accessSchemaReady;
}

function decodeDisplayName(request: Request, fallback: string): string {
  const encoded = request.headers.get("oai-authenticated-user-full-name");
  const encoding = request.headers.get("oai-authenticated-user-full-name-encoding");
  if (!encoded || encoding !== "percent-encoded-utf-8") return fallback;
  try {
    return decodeURIComponent(encoded);
  } catch {
    return fallback;
  }
}

function authenticatedIdentity(request: Request): AuthenticatedIdentity {
  const userId = request.headers.get("oai-authenticated-user-id")?.trim();
  const email = request.headers.get("oai-authenticated-user-email")?.trim().toLowerCase();
  if (userId && email) {
    return { userId, email, displayName: decodeDisplayName(request, email) };
  }

  const hostname = new URL(request.url).hostname;
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return {
      userId: "local-owner",
      email: "local-owner@bodi.internal",
      displayName: "本地管理员",
    };
  }
  throw new AccessError("请先通过博笛私有站点身份验证", 401);
}

export async function getAccessPrincipal(request: Request): Promise<AccessPrincipal> {
  const database = getDatabase();
  await ensureAccessSchema(database);
  const identity = authenticatedIdentity(request);
  const total = await database
    .prepare("SELECT COUNT(*) AS count FROM collaboration_members")
    .first<{ count: number }>();

  if (Number(total?.count ?? 0) === 0) {
    const bootstrapUserId = (env as typeof env & { BOOTSTRAP_ADMIN_USER_ID?: string }).BOOTSTRAP_ADMIN_USER_ID?.trim();
    if (identity.userId !== "local-owner" && (!bootstrapUserId || identity.userId !== bootstrapUserId)) {
      throw new AccessError("该账号尚未加入内部协同成员", 403);
    }
    await database
      .prepare(`
        INSERT OR IGNORE INTO collaboration_members
          (id, user_id, email, display_name, role, status, created_by_user_id)
        VALUES (?1, ?2, ?3, ?4, 'admin', 'active', ?2)
      `)
      .bind(crypto.randomUUID(), identity.userId, identity.email, identity.displayName)
      .run();
  }

  let member = await database
    .prepare(`
      SELECT id, user_id, email, display_name, role, status
      FROM collaboration_members
      WHERE user_id = ?1 OR email = ?2
      LIMIT 1
    `)
    .bind(identity.userId, identity.email)
    .first<MembershipRow>();

  if (!member) {
    throw new AccessError("该账号已进入私有站点，但尚未分配项目角色", 403);
  }
  if (member.status !== "active") {
    throw new AccessError("该成员账号已停用", 403);
  }

  if (!member.user_id || member.display_name !== identity.displayName) {
    await database
      .prepare(`
        UPDATE collaboration_members
        SET user_id = ?1, display_name = ?2, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?3
      `)
      .bind(identity.userId, identity.displayName, member.id)
      .run();
    member = { ...member, user_id: identity.userId, display_name: identity.displayName };
  }

  const access = await database
    .prepare(`
      SELECT project_key, access_level
      FROM project_access
      WHERE member_id = ?1
      ORDER BY project_key
    `)
    .bind(member.id)
    .all<ProjectAccessRow>();

  return {
    memberId: member.id,
    userId: identity.userId,
    email: identity.email,
    displayName: member.display_name || identity.displayName,
    role: member.role,
    projects: access.results,
  };
}

const LEVEL_RANK: Record<ProjectAccessLevel, number> = {
  viewer: 1,
  contributor: 2,
  editor: 3,
  manager: 4,
};

const ROLE_LIMIT: Record<TeamRole, number> = {
  viewer: 1,
  sales: 2,
  designer: 3,
  project_manager: 4,
  admin: 5,
};

const ACTION_RANK: Record<AccessAction, number> = {
  read: 1,
  create: 2,
  upload: 2,
  update: 3,
  delete: 4,
  manage: 5,
};

export function assertProjectAccess(
  principal: AccessPrincipal,
  projectKey: string,
  action: AccessAction,
  isOwner = false,
): void {
  if (principal.role === "admin") return;
  const project = principal.projects.find((entry) => entry.project_key === projectKey);
  if (!project) throw new AccessError("您没有该项目的数据权限", 403);
  const effectiveRank = Math.min(ROLE_LIMIT[principal.role], LEVEL_RANK[project.access_level]);
  const requiredRank = action === "update" && isOwner ? 2 : ACTION_RANK[action];
  if (effectiveRank < requiredRank) {
    throw new AccessError("当前角色无权执行此操作", 403);
  }
}

export function accessErrorResponse(error: unknown): Response | null {
  if (!(error instanceof AccessError)) return null;
  return Response.json({ error: error.message }, { status: error.status });
}

export function projectKeyForEntity(entityId: string): string {
  return entityId.startsWith("design-camp-") ? "design-camp" : "business-operations";
}
