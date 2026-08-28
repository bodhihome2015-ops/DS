import { env } from "cloudflare:workers";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_KEY_BYTES = 512;
const MAX_FILENAME_BYTES = 180;
const MAX_MULTIPART_OVERHEAD_BYTES = 128 * 1024;
const textEncoder = new TextEncoder();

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
    const key = normalizeKey(new URL(request.url).searchParams.get("key"));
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
    if (error instanceof Error && error.message.startsWith("key ")) {
      return badRequest(error);
    }
    return serverError(error);
  }
}

export async function POST(request: Request) {
  try {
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
    const requestedKey = formData.get("key");
    if (requestedKey !== null && typeof requestedKey !== "string") {
      return Response.json({ error: "key must be a string" }, { status: 400 });
    }
    const key = requestedKey
      ? normalizeKey(requestedKey)
      : `uploads/${crypto.randomUUID()}-${originalName}`;
    const uploadedAt = new Date().toISOString();
    const normalizedType = contentType(file.type);

    await getBucket().put(key, file.stream(), {
      httpMetadata: { contentType: normalizedType },
      customMetadata: { originalName, uploadedAt },
    });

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
    if (error instanceof Error && error.message.startsWith("key ")) {
      return badRequest(error);
    }
    return serverError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const key = normalizeKey(new URL(request.url).searchParams.get("key"));
    const bucket = getBucket();
    const existing = await bucket.head(key);
    if (!existing) {
      return Response.json({ error: "File not found" }, { status: 404 });
    }
    await bucket.delete(key);
    return Response.json({ deleted: true, key });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("key ")) {
      return badRequest(error);
    }
    return serverError(error);
  }
}
