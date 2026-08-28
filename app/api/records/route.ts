import { env } from "cloudflare:workers";
import {
  accessErrorResponse,
  assertProjectAccess,
  getAccessPrincipal,
  projectKeyForEntity,
} from "@/app/lib/server-access";

const MAX_ENTITY_ID_LENGTH = 128;
const MAX_TITLE_LENGTH = 300;
const MAX_STATUS_LENGTH = 64;
const MAX_DATA_BYTES = 256 * 1024;

type RawRecord = {
  id: string;
  entity_id: string;
  title: string;
  status: string;
  data: string;
  project_key: string;
  owner_user_id: string;
  visibility: string;
  created_at: string;
  updated_at: string;
};

type RecordPayload = {
  entityId?: unknown;
  title?: unknown;
  status?: unknown;
  data?: unknown;
  projectKey?: unknown;
  visibility?: unknown;
  action?: unknown;
};

type StoredFileData = {
  key: string;
  name: string;
  size: number;
  type: string;
  url: string;
};

type RecordValue = string | number | boolean | null | StoredFileData;
type RecordData = Record<string, RecordValue>;

const CREATE_RECORDS_TABLE = `
  CREATE TABLE IF NOT EXISTS records (
    id TEXT PRIMARY KEY NOT NULL,
    entity_id TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT '待处理',
    data TEXT NOT NULL DEFAULT '{}',
    project_key TEXT NOT NULL DEFAULT 'business-operations',
    owner_user_id TEXT NOT NULL DEFAULT '',
    visibility TEXT NOT NULL DEFAULT 'project',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`;

const CREATE_ENTITY_UPDATED_INDEX = `
  CREATE INDEX IF NOT EXISTS idx_records_entity_updated_at
  ON records (entity_id, updated_at, id)
`;

const CREATE_ENTITY_STATUS_INDEX = `
  CREATE INDEX IF NOT EXISTS idx_records_entity_status
  ON records (entity_id, status)
`;

const CREATE_PROJECT_UPDATED_INDEX = `
  CREATE INDEX IF NOT EXISTS idx_records_project_updated_at
  ON records (project_key, updated_at, id)
`;

const CREATE_OWNER_UPDATED_INDEX = `
  CREATE INDEX IF NOT EXISTS idx_records_owner_updated_at
  ON records (owner_user_id, updated_at, id)
`;

let schemaReady: Promise<void> | undefined;

function getDatabase(): D1Database {
  const database = (env as typeof env & { DB?: D1Database }).DB;
  if (!database) {
    throw new Error("D1 binding `DB` is unavailable");
  }
  return database;
}

async function ensureSchema(database: D1Database): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      await database.batch([
        database.prepare(CREATE_RECORDS_TABLE),
        database.prepare(CREATE_ENTITY_UPDATED_INDEX),
        database.prepare(CREATE_ENTITY_STATUS_INDEX),
      ]);
      const columns = await database.prepare("PRAGMA table_info(records)").all<{ name: string }>();
      const names = new Set(columns.results.map((column) => column.name));
      if (!names.has("project_key")) {
        await database.prepare("ALTER TABLE records ADD COLUMN project_key TEXT NOT NULL DEFAULT 'business-operations'").run();
      }
      if (!names.has("owner_user_id")) {
        await database.prepare("ALTER TABLE records ADD COLUMN owner_user_id TEXT NOT NULL DEFAULT ''").run();
      }
      if (!names.has("visibility")) {
        await database.prepare("ALTER TABLE records ADD COLUMN visibility TEXT NOT NULL DEFAULT 'project'").run();
      }
      await database.batch([
        database.prepare(CREATE_PROJECT_UPDATED_INDEX),
        database.prepare(CREATE_OWNER_UPDATED_INDEX),
      ]);
      await database.prepare("PRAGMA optimize").run();
    })().catch((error) => {
      schemaReady = undefined;
      throw error;
    });
  }
  await schemaReady;
}

function textField(
  value: unknown,
  name: string,
  maximumLength: number,
  required: boolean,
): string | undefined {
  if (value === undefined) {
    if (required) throw new Error(`${name} is required`);
    return undefined;
  }
  if (typeof value !== "string") throw new Error(`${name} must be a string`);
  const normalized = value.trim();
  if (required && !normalized) throw new Error(`${name} is required`);
  if (!required && !normalized) throw new Error(`${name} cannot be empty`);
  if (normalized.length > maximumLength) {
    throw new Error(`${name} must be at most ${maximumLength} characters`);
  }
  return normalized;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isStoredFileData(value: unknown): value is StoredFileData {
  if (!isPlainObject(value)) return false;
  return (
    typeof value.key === "string" &&
    typeof value.name === "string" &&
    typeof value.size === "number" &&
    Number.isFinite(value.size) &&
    value.size >= 0 &&
    typeof value.type === "string" &&
    typeof value.url === "string"
  );
}

function normalizeData(value: unknown): RecordData {
  if (!isPlainObject(value)) {
    throw new Error("data must be a JSON object");
  }

  const normalized = Object.create(null) as RecordData;
  for (const [key, fieldValue] of Object.entries(value)) {
    if (
      fieldValue === null ||
      typeof fieldValue === "string" ||
      typeof fieldValue === "boolean"
    ) {
      normalized[key] = fieldValue;
      continue;
    }
    if (typeof fieldValue === "number" && Number.isFinite(fieldValue)) {
      normalized[key] = fieldValue;
      continue;
    }
    if (isStoredFileData(fieldValue)) {
      normalized[key] = {
        key: fieldValue.key,
        name: fieldValue.name,
        size: fieldValue.size,
        type: fieldValue.type,
        url: fieldValue.url,
      };
      continue;
    }
    throw new Error(
      `data.${key} must be text, a finite number, a boolean, null, or an uploaded file`,
    );
  }
  return normalized;
}

function serializeData(value: unknown): string {
  const serialized = JSON.stringify(normalizeData(value ?? {}));
  if (new TextEncoder().encode(serialized).byteLength > MAX_DATA_BYTES) {
    throw new Error("data must be at most 256KB");
  }
  return serialized;
}

function parseData(value: string): RecordData {
  try {
    return normalizeData(JSON.parse(value));
  } catch {
    return {};
  }
}

function toRecord(row: RawRecord) {
  return {
    id: row.id,
    entityId: row.entity_id,
    title: row.title,
    status: row.status,
    data: parseData(row.data),
    projectKey: row.project_key,
    ownerUserId: row.owner_user_id,
    visibility: row.visibility,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function badRequest(error: unknown): Response {
  const message = error instanceof Error ? error.message : "Invalid request";
  return Response.json({ error: message }, { status: 400 });
}

function serverError(error: unknown): Response {
  const message = error instanceof Error ? error.message : "Unexpected error";
  return Response.json({ error: message }, { status: 500 });
}

const demoRecords = [
  {
    id: "demo-customer-001",
    entityId: "77a0a6ee-3b62-4189-b36f-81d1dc9808a0",
    title: "李先生 · 顺义两层自建房",
    status: "待处理",
    data: {
      F_OT9MDLRV: "KH-2026-0801",
      F_GGUSDAHQ: "李先生",
      F_6WZL254S: "两层自建房",
      F_C1MUNXZ8: "北京市顺义区",
      F_FU5JAZSZ: "后沙峪镇示范街 18 号",
      F_VBV9VRKE: "2026-08-01",
      F_2VNXMUOI: "门店到访",
      F_VFYAXNBH: "王敏",
    },
  },
  {
    id: "demo-customer-002",
    entityId: "77a0a6ee-3b62-4189-b36f-81d1dc9808a0",
    title: "张女士 · 怀柔乡宅改造",
    status: "进行中",
    data: {
      F_OT9MDLRV: "KH-2026-0802",
      F_GGUSDAHQ: "张女士",
      F_6WZL254S: "乡宅改造",
      F_C1MUNXZ8: "北京市怀柔区",
      F_FU5JAZSZ: "桥梓镇北宅村",
      F_VBV9VRKE: "2026-08-03",
      F_2VNXMUOI: "老客转介绍",
      F_VFYAXNBH: "赵磊",
    },
  },
  {
    id: "demo-contract-001",
    entityId: "6ad2f09f-a88c-4072-98af-a77e03cdcdd6",
    title: "BD-2026-0808 结构主体合同",
    status: "已完成",
    data: {
      F_QOM7F1IF: "BD-2026-0808",
      F_CHQH9NVI: "2026-08-06",
      F_YRKWRLXH: "张女士",
      F_2OZPOYBX: "北京市怀柔区桥梓镇北宅村",
      F_D4NUNLFX: "赵磊",
      F_C4NHIDWB: 286000,
      F_61HI5MBY: "乡宅改造",
    },
  },
  {
    id: "demo-project-001",
    entityId: "547f940d-30d7-40b0-8d7d-4977c114f836",
    title: "密云溪翁庄项目",
    status: "进行中",
    data: {
      ENGPLANNO: "GC-2026-007",
      ENGNAME: "密云溪翁庄项目",
      ENGPRONO: "陈先生",
      ENGTYPE: "主体新建",
      ENGMANAGER: "刘工",
      REQJFATE: "2026-12-20",
      STARTDATE: "2026-07-18",
      PLANDESC: "基础施工阶段，当前完成约 32%",
    },
  },
  {
    id: "demo-procurement-001",
    entityId: "a7f479be-5832-4fa1-aff3-f5a2ebe05b93",
    title: "钢筋材料询价单",
    status: "待审核",
    data: {
      F_DURAEEP2: "CG-2026-0031",
      F_33VOUTEM: "2026-08-07",
      F_8ZUU5POJ: "周强",
      F_QDREFSGL: "京北建材",
      F_ZVOQW5CA: 46800,
      F_8ZSURXX4: 12,
      F_8J40JJGT: "待审核",
    },
  },
  {
    id: "demo-service-001",
    entityId: "f3b08315-ec80-4de7-84b7-2e47c86cced3",
    title: "门窗密封复检工单",
    status: "已完成",
    data: {
      F_X2XRWEF1: "WX-2026-0019",
      F_I7WDPRE0: "BD-2026-0612",
      F_23OGVLY7: "陈先生",
      F_JUN98VCZ: "门窗密封复检",
      F_TGGKGQPG: "孙师傅",
      F_12GAAAPT: "2026-08-05",
      F_GVL9DDZH: "已完成",
    },
  },
] as const;

export async function GET(request: Request) {
  try {
    const database = getDatabase();
    await ensureSchema(database);
    const url = new URL(request.url);
    const principal = await getAccessPrincipal(request);

    if (url.searchParams.get("summary") === "1") {
      if (principal.role !== "admin") {
        return Response.json({ counts: {}, total: 0, pending: 0 });
      }
      const [totalsResult, countsResult] = await database.batch([
        database.prepare(`
          SELECT
            COUNT(*) AS total,
            COALESCE(
              SUM(CASE WHEN status IN ('pending', '待处理', '待审核') THEN 1 ELSE 0 END),
              0
            ) AS pending
          FROM records
        `),
        database.prepare(`
          SELECT entity_id, COUNT(*) AS count
          FROM records
          GROUP BY entity_id
          ORDER BY entity_id
        `),
      ]);
      const totals = (totalsResult.results[0] ?? { total: 0, pending: 0 }) as {
        total: number;
        pending: number;
      };
      const counts = Object.fromEntries(
        (countsResult.results as Array<{ entity_id: string; count: number }>).map(
          (row) => [row.entity_id, Number(row.count)],
        ),
      );
      return Response.json({
        counts,
        total: Number(totals.total),
        pending: Number(totals.pending),
      });
    }

    let entityId: string;
    try {
      entityId = textField(
        url.searchParams.get("entityId") ?? undefined,
        "entityId",
        MAX_ENTITY_ID_LENGTH,
        true,
      )!;
    } catch (error) {
      return badRequest(error);
    }
    const projectKey = projectKeyForEntity(entityId);
    assertProjectAccess(principal, projectKey, "read");

    const query = (url.searchParams.get("q") ?? "").trim().slice(0, 200);
    const statement = query
      ? database
          .prepare(`
            SELECT id, entity_id, title, status, data, project_key, owner_user_id, visibility, created_at, updated_at
            FROM records
            WHERE entity_id = ?1 AND project_key = ?3
              AND (?4 = 'admin' OR visibility = 'project' OR owner_user_id = ?5)
              AND (title LIKE ?2 OR status LIKE ?2 OR data LIKE ?2)
            ORDER BY updated_at DESC, id DESC
            LIMIT 200
          `)
          .bind(entityId, `%${query}%`, projectKey, principal.role, principal.userId)
      : database
          .prepare(`
            SELECT id, entity_id, title, status, data, project_key, owner_user_id, visibility, created_at, updated_at
            FROM records
            WHERE entity_id = ?1 AND project_key = ?2
              AND (?3 = 'admin' OR visibility = 'project' OR owner_user_id = ?4)
            ORDER BY updated_at DESC, id DESC
            LIMIT 200
          `)
          .bind(entityId, projectKey, principal.role, principal.userId);
    const result = await statement.all<RawRecord>();
    return Response.json({ records: result.results.map(toRecord) });
  } catch (error) {
    const accessResponse = accessErrorResponse(error);
    if (accessResponse) return accessResponse;
    return serverError(error);
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Request body must be a JSON object" }, { status: 400 });
  }
  const payload = body as RecordPayload;

  try {
    const database = getDatabase();
    await ensureSchema(database);
    const principal = await getAccessPrincipal(request);

    if (payload.action === "seed") {
      assertProjectAccess(principal, "business-operations", "manage");
      const demoIds = demoRecords.map((record) => record.id);
      const existing = await database
        .prepare(`
          SELECT COUNT(*) AS count
          FROM records
          WHERE id IN (?1, ?2, ?3, ?4, ?5, ?6)
        `)
        .bind(...demoIds)
        .first<{ count: number }>();

      await database.batch(
        demoRecords.map((record) =>
          database
            .prepare(`
              INSERT INTO records
                (id, entity_id, title, status, data, project_key, owner_user_id, visibility, created_at, updated_at)
              VALUES (?1, ?2, ?3, ?4, ?5, 'business-operations', ?6, 'project', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
              ON CONFLICT(id) DO UPDATE SET
                entity_id = excluded.entity_id,
                title = excluded.title,
                status = excluded.status,
                data = excluded.data,
                project_key = excluded.project_key,
                owner_user_id = excluded.owner_user_id,
                visibility = excluded.visibility,
                updated_at = CURRENT_TIMESTAMP
            `)
            .bind(
              record.id,
              record.entityId,
              record.title,
              record.status,
              JSON.stringify(record.data),
              principal.userId,
          ),
        ),
      );
      const inserted = Math.max(0, demoRecords.length - Number(existing?.count ?? 0));
      return Response.json({ inserted });
    }

    if (payload.action !== undefined) {
      return Response.json({ error: "Unsupported action" }, { status: 400 });
    }

    const entityId = textField(
      payload.entityId,
      "entityId",
      MAX_ENTITY_ID_LENGTH,
      true,
    )!;
    const title = textField(payload.title, "title", MAX_TITLE_LENGTH, true)!;
    const status =
      textField(payload.status, "status", MAX_STATUS_LENGTH, false) ?? "待处理";
    const data = serializeData(payload.data);
    const projectKey = textField(payload.projectKey, "projectKey", 80, false) ?? projectKeyForEntity(entityId);
    const visibility = textField(payload.visibility, "visibility", 20, false) ?? "project";
    if (!(["project", "private"] as const).includes(visibility as "project" | "private")) {
      return Response.json({ error: "visibility must be project or private" }, { status: 400 });
    }
    assertProjectAccess(principal, projectKey, "create");
    const id = crypto.randomUUID();

    const record = await database
      .prepare(`
        INSERT INTO records (id, entity_id, title, status, data, project_key, owner_user_id, visibility)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
        RETURNING id, entity_id, title, status, data, project_key, owner_user_id, visibility, created_at, updated_at
      `)
      .bind(id, entityId, title, status, data, projectKey, principal.userId, visibility)
      .first<RawRecord>();

    return Response.json({ record: toRecord(record!) }, { status: 201 });
  } catch (error) {
    const accessResponse = accessErrorResponse(error);
    if (accessResponse) return accessResponse;
    if (error instanceof Error && /required|must|cannot|Unsupported/.test(error.message)) {
      return badRequest(error);
    }
    return serverError(error);
  }
}

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Request body must be a JSON object" }, { status: 400 });
  }
  const payload = body as RecordPayload & { id?: unknown };

  try {
    const id = textField(payload.id, "id", 128, true)!;
    const assignments: string[] = [];
    const values: unknown[] = [];

    if (payload.title !== undefined) {
      assignments.push(`title = ?${values.length + 1}`);
      values.push(textField(payload.title, "title", MAX_TITLE_LENGTH, true)!);
    }
    if (payload.status !== undefined) {
      assignments.push(`status = ?${values.length + 1}`);
      values.push(textField(payload.status, "status", MAX_STATUS_LENGTH, true)!);
    }
    if (payload.data !== undefined) {
      assignments.push(`data = ?${values.length + 1}`);
      values.push(serializeData(payload.data));
    }
    if (assignments.length === 0) {
      return Response.json(
        { error: "At least one of title, status, or data is required" },
        { status: 400 },
      );
    }

    assignments.push("updated_at = CURRENT_TIMESTAMP");
    values.push(id);
    const idParameter = values.length;
    const database = getDatabase();
    await ensureSchema(database);
    const principal = await getAccessPrincipal(request);
    const existing = await database
      .prepare("SELECT project_key, owner_user_id FROM records WHERE id = ?1")
      .bind(id)
      .first<{ project_key: string; owner_user_id: string }>();
    if (!existing) return Response.json({ error: "Record not found" }, { status: 404 });
    assertProjectAccess(principal, existing.project_key, "update", existing.owner_user_id === principal.userId);
    const record = await database
      .prepare(`
        UPDATE records
        SET ${assignments.join(", ")}
        WHERE id = ?${idParameter}
        RETURNING id, entity_id, title, status, data, project_key, owner_user_id, visibility, created_at, updated_at
      `)
      .bind(...values)
      .first<RawRecord>();

    if (!record) {
      return Response.json({ error: "Record not found" }, { status: 404 });
    }
    return Response.json({ record: toRecord(record) });
  } catch (error) {
    const accessResponse = accessErrorResponse(error);
    if (accessResponse) return accessResponse;
    if (error instanceof Error && /required|must|cannot/.test(error.message)) {
      return badRequest(error);
    }
    return serverError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url);
    const id = textField(
      url.searchParams.get("id") ?? undefined,
      "id",
      128,
      true,
    )!;
    const database = getDatabase();
    await ensureSchema(database);
    const principal = await getAccessPrincipal(request);
    const existing = await database
      .prepare("SELECT project_key, owner_user_id FROM records WHERE id = ?1")
      .bind(id)
      .first<{ project_key: string; owner_user_id: string }>();
    if (!existing) return Response.json({ error: "Record not found" }, { status: 404 });
    assertProjectAccess(principal, existing.project_key, "delete", existing.owner_user_id === principal.userId);
    const result = await database
      .prepare("DELETE FROM records WHERE id = ?1")
      .bind(id)
      .run();
    if (!result.meta.changes) {
      return Response.json({ error: "Record not found" }, { status: 404 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    const accessResponse = accessErrorResponse(error);
    if (accessResponse) return accessResponse;
    if (error instanceof Error && /required|must|cannot/.test(error.message)) {
      return badRequest(error);
    }
    return serverError(error);
  }
}
