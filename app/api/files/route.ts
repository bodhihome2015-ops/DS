import { env } from "cloudflare:workers";
import {
  accessErrorResponse,
  assertProjectAccess,
  getAccessPrincipal,
  getDatabase,
} from "@/app/lib/server-access";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_KEY_BYTES = 512;
const MAX_FILENAME_BYTES = 180;
const MAX_MULTIPART_OVERHEAD_BYTES = 128 * 1024;
const textEncoder = new TextEncoder();

type UploadedFileRow = {
  key: string;
  project_key: string;
  owner_user_id: string;
  visibility: "project" | "private";
  name: string;
  size: number;
  type: string;
};

const CREATE_UPLOADED_FILES_TABLE = `
  CREATE TABLE IF NOT EXISTS uploaded_files (
    key TEXT PRIMARY KEY NOT NULL,
    project_key TEXT NOT NULL,
    owner_user_id TEXT NOT NULL,
    visibility TEXT NOT NULL DEFAULT 'project',
    name TEXT NOT NULL,
    size INTEGER NOT NULL,
    type TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`;

const CREATE_FILES_PROJECT_INDEX = `
  CREATE INDEX IF NOT EXISTS idx_uploaded_files_project_created
  ON uploaded_files (project_key, created_at)
`;

const CREATE_FILES_OWNER_INDEX = `
  CREATE INDEX IF NOT EXISTS idx_uploaded_files_owner_created
  ON uploaded_files (owner_user_id, created_at)
`;

let filesSchemaReady: Promise<void> | undefined;

async function ensureFilesSchema(database = getDatabase()) {
  if (!filesSchemaReady) {
    filesSchemaReady = database
      .batch([
        database.prepare(CREATE_UPLOADED_FILES_TABLE),
        database.prepare(CREATE_FILES_PROJECT_INDEX),
        database.prepare(CREATE_FILES_OWNER_INDEX),
      ])
      .then(() => undefined)
      .catch((error) => {
        filesSchemaReady = undefined;
        throw error;
      });
  }
  await filesSchemaReady;
}

function hasControlCharacter(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0)!;
    if (codePoint <= 31 || codePoint === 127) return true;
  }
  return false;
}

function getBucket(): R2Bucket {
  const bucket = (env as typeof env & { FILES?: R2Bucket }).FILES;
  if (!bucket) {
    throw new Error("R2 binding `FILES` is unavailable");
  }
  return bucket;
}

function normalizeKey(value: string | null): string {
  const key = (value ?? "").trim().replaceAll("\\", "/").replace(/^\/+/, "");
  if (!key) throw new Error("key is required");
  if (textEncoder.encode(key).byteLength > MAX_KEY_BYTES) {
    throw new Error(`key must be at most ${MAX_KEY_BYTES} UTF-8 bytes`);
  }
  if (key.split("/").some((part) => part === ".." || part === "." || !part)) {
    throw new Error("key contains an invalid path segment");
  }
  if (hasControlCharacter(key)) {
    throw new Error("key contains a control character");
  }
  return key;
}

function truncateUtf8(value: string, maximumBytes: number): string {
  if (textEncoder.encode(value).byteLength <= maximumBytes) return value;
  let result = "";
  let byteLength = 0;
  for (const character of value) {
    const characterBytes = textEncoder.encode(character).byteLength;
    if (byteLength + characterBytes > maximumBytes) break;
    result += character;
    byteLength += characterBytes;
  }
  return result;
}

function safeFilename(name: string): string {
  const normalized = name.normalize("NFKC");
  let sanitized = "";
  for (const character of normalized) {
    sanitized +=
      hasControlCharacter(character) || '\\/:*?"<>|'.includes(character)
        ? "-"
        : character;
  }
  const cleaned = sanitized
    .replace(/\s+/g, " ")
    .trim();
  return truncateUtf8(cleaned, MAX_FILENAME_BYTES) || "upload";
}

function contentType(value: string): string {
  const normalized = value.trim().slice(0, 255);
  return /^[A-Za-z0-9][A-Za-z0-9!#$&^_.+-]*\/[A-Za-z0-9][A-Za-z0-9!#$&^_.+-]*$/.test(
    normalized,
  )
    ? normalized
    : "application/octet-stream";
}

function badRequest(error: unknown): Response {
  const message = error instanceof Error ? error.message : "Invalid request";
  return Response.json({ error: message }, { status: 400 });
}

function serverError(error: unknown): Response {
  const message = error instanceof Error ? error.message : "Unexpected error";
  return Response.json({ error: message }, { status: 500 });
}

export async function GET(request: Request) {
  try {
    const principal = await getAccessPrincipal(request);
    const database = getDatabase();
    await ensureFilesSchema(database);
    const key = normalizeKey(new URL(request.url).searchParams.get("key"));
    const metadata = await database
      .prepare(`
        SELECT key, project_key, owner_user_id, visibility, name, size, type
        FROM uploaded_files WHERE key = ?1
      `)
      .bind(key)
      .first<UploadedFileRow>();
    if (!metadata) return Response.json({ error: "File not found" }, { status: 404 });
    assertProjectAccess(principal, metadata.project_key, "read");
    if (metadata.visibility === "private" && principal.role !== "admin" && metadata.owner_user_id !== principal.userId) {
      return Response.json({ error: "该文件仅上传者可查看" }, { status: 403 });
    }
    const object = await getBucket().get(key);
    if (!object) {
      return Response.json({ error: "File not found" }, { status: 404 });
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);
    headers.set("content-length", String(object.size));
    headers.set("cache-control", "private, max-age=0, must-revalidate");
    headers.set("x-content-type-options", "nosniff");
    const downloadName = safeFilename(
      object.customMetadata?.originalName ?? key.split("/").at(-1) ?? "download",
    );
    headers.set(
      "content-disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`,
    );
    return new Response(object.body, { headers });
  } catch (error) {
    const accessResponse = accessErrorResponse(error);
    if (accessResponse) return accessResponse;
    if (error instanceof Error && error.message.startsWith("key ")) {
      return badRequest(error);
    }
    return serverError(error);
  }
}

export async function POST(request: Request) {
  try {
    const principal = await getAccessPrincipal(request);
    const contentLength = Number(request.headers.get("content-length"));
    if (
      Number.isFinite(contentLength) &&
      contentLength > MAX_FILE_BYTES + MAX_MULTIPART_OVERHEAD_BYTES
    ) {
      return Response.json(
        { error: "file must be 10MB or smaller", maxBytes: MAX_FILE_BYTES },
        { status: 413 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return Response.json(
        { error: "multipart field `file` is required" },
        { status: 400 },
      );
    }
    if (file.size === 0) {
      return Response.json({ error: "file cannot be empty" }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return Response.json(
        { error: "file must be 10MB or smaller", maxBytes: MAX_FILE_BYTES },
        { status: 413 },
      );
    }

    const originalName = safeFilename(file.name);
    const projectKeyValue = formData.get("projectKey");
    const projectKey = typeof projectKeyValue === "string" && projectKeyValue.trim()
      ? projectKeyValue.trim().slice(0, 80)
      : "business-operations";
    const visibilityValue = formData.get("visibility");
    const visibility = visibilityValue === "private" ? "private" : "project";
    assertProjectAccess(principal, projectKey, "upload");
    const requestedKey = formData.get("key");
    if (requestedKey !== null && typeof requestedKey !== "string") {
      return Response.json({ error: "key must be a string" }, { status: 400 });
    }
    if (requestedKey && principal.role !== "admin") {
      return Response.json({ error: "Only administrators can choose a storage key" }, { status: 403 });
    }
    const key = requestedKey
      ? normalizeKey(requestedKey)
      : `projects/${projectKey}/${crypto.randomUUID()}-${originalName}`;
    const uploadedAt = new Date().toISOString();
    const normalizedType = contentType(file.type);

    await getBucket().put(key, file.stream(), {
      httpMetadata: { contentType: normalizedType },
      customMetadata: { originalName, uploadedAt },
    });
    const database = getDatabase();
    await ensureFilesSchema(database);
    await database
      .prepare(`
        INSERT INTO uploaded_files
          (key, project_key, owner_user_id, visibility, name, size, type)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
      `)
      .bind(key, projectKey, principal.userId, visibility, originalName, file.size, normalizedType)
      .run();

    return Response.json(
      {
        file: {
          key,
          name: originalName,
          size: file.size,
          type: normalizedType,
          url: `/api/files?key=${encodeURIComponent(key)}`,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const accessResponse = accessErrorResponse(error);
    if (accessResponse) return accessResponse;
    if (error instanceof Error && error.message.startsWith("key ")) {
      return badRequest(error);
    }
    return serverError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const principal = await getAccessPrincipal(request);
    const key = normalizeKey(new URL(request.url).searchParams.get("key"));
    const database = getDatabase();
    await ensureFilesSchema(database);
    const metadata = await database
      .prepare("SELECT key, project_key, owner_user_id, visibility, name, size, type FROM uploaded_files WHERE key = ?1")
      .bind(key)
      .first<UploadedFileRow>();
    if (!metadata) return Response.json({ error: "File not found" }, { status: 404 });
    assertProjectAccess(principal, metadata.project_key, "delete", metadata.owner_user_id === principal.userId);
    const bucket = getBucket();
    const existing = await bucket.head(key);
    if (!existing) {
      return Response.json({ error: "File not found" }, { status: 404 });
    }
    await bucket.delete(key);
    await database.prepare("DELETE FROM uploaded_files WHERE key = ?1").bind(key).run();
    return Response.json({ deleted: true, key });
  } catch (error) {
    const accessResponse = accessErrorResponse(error);
    if (accessResponse) return accessResponse;
    if (error instanceof Error && error.message.startsWith("key ")) {
      return badRequest(error);
    }
    return serverError(error);
  }
}
