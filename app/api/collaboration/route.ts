import {
  accessErrorResponse,
  getAccessPrincipal,
  getDatabase,
  type AccessPrincipal,
} from "@/app/lib/server-access";
import {
  PROJECT_ACCESS_LEVELS,
  TEAM_ROLES,
  type ProjectAccessLevel,
  type TeamRole,
} from "@/app/lib/collaboration";

type MemberRow = {
  id: string;
  user_id: string | null;
  email: string;
  display_name: string;
  role: TeamRole;
  status: "active" | "disabled";
  project_key: string | null;
  access_level: ProjectAccessLevel | null;
};

function sessionFor(principal: AccessPrincipal) {
  return {
    id: principal.memberId,
    email: principal.email,
    displayName: principal.displayName,
    role: principal.role,
    canManageMembers: principal.role === "admin",
    projects: principal.projects.map((entry) => ({
      projectKey: entry.project_key,
      accessLevel: entry.access_level,
    })),
  };
}

export async function GET(request: Request) {
  try {
    const principal = await getAccessPrincipal(request);
    const database = getDatabase();
    const result = await database
      .prepare(`
        SELECT
          m.id, m.user_id, m.email, m.display_name, m.role, m.status,
          p.project_key, p.access_level
        FROM collaboration_members m
        LEFT JOIN project_access p ON p.member_id = m.id
        WHERE m.status = 'active'
        ORDER BY CASE m.role
          WHEN 'admin' THEN 1 WHEN 'project_manager' THEN 2 WHEN 'designer' THEN 3
          WHEN 'sales' THEN 4 ELSE 5 END, m.email, p.project_key
      `)
      .all<MemberRow>();
    const visibleRows = principal.role === "admin"
      ? result.results
      : result.results.filter((row) =>
          row.id === principal.memberId ||
          principal.projects.some((entry) => entry.project_key === row.project_key),
        );
    return Response.json({
      session: sessionFor(principal),
      members: visibleRows.map((row) => ({
        id: row.id,
        email: row.email,
        displayName: row.display_name || row.email,
        role: row.role,
        status: row.status,
        accountBound: Boolean(row.user_id),
        projectKey: row.project_key,
        accessLevel: row.access_level,
      })),
    });
  } catch (error) {
    return accessErrorResponse(error) ?? Response.json({ error: "协同权限读取失败" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const principal = await getAccessPrincipal(request);
    if (principal.role !== "admin") {
      return Response.json({ error: "只有系统管理员可以配置成员" }, { status: 403 });
    }
    const body = (await request.json()) as Record<string, unknown>;
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const displayName = typeof body.displayName === "string" ? body.displayName.trim().slice(0, 80) : "";
    const role = body.role as TeamRole;
    const projectKey = typeof body.projectKey === "string" ? body.projectKey.trim().slice(0, 80) : "";
    const accessLevel = body.accessLevel as ProjectAccessLevel;
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return Response.json({ error: "请输入有效的成员邮箱" }, { status: 400 });
    }
    if (!TEAM_ROLES.some((option) => option.value === role) || role === "admin") {
      return Response.json({ error: "新增成员角色无效" }, { status: 400 });
    }
    if (!projectKey || !PROJECT_ACCESS_LEVELS.some((option) => option.value === accessLevel)) {
      return Response.json({ error: "项目与权限级别不能为空" }, { status: 400 });
    }

    const database = getDatabase();
    const memberId = crypto.randomUUID();
    await database
      .prepare(`
        INSERT INTO collaboration_members
          (id, email, display_name, role, status, created_by_user_id)
        VALUES (?1, ?2, ?3, ?4, 'active', ?5)
        ON CONFLICT(email) DO UPDATE SET
          display_name = excluded.display_name,
          role = excluded.role,
          status = 'active',
          updated_at = CURRENT_TIMESTAMP
      `)
      .bind(memberId, email, displayName || email, role, principal.userId)
      .run();
    const member = await database
      .prepare("SELECT id FROM collaboration_members WHERE email = ?1")
      .bind(email)
      .first<{ id: string }>();
    await database
      .prepare(`
        INSERT INTO project_access (id, member_id, project_key, access_level)
        VALUES (?1, ?2, ?3, ?4)
        ON CONFLICT(member_id, project_key) DO UPDATE SET
          access_level = excluded.access_level,
          updated_at = CURRENT_TIMESTAMP
      `)
      .bind(crypto.randomUUID(), member!.id, projectKey, accessLevel)
      .run();
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    return accessErrorResponse(error) ?? Response.json({ error: "成员配置失败" }, { status: 500 });
  }
}
