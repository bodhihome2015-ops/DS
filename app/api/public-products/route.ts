import { getDatabase } from "@/app/lib/server-access";

type PublicProductRow = {
  id: string;
  title: string;
  status: string;
  data: string;
  created_at: string;
  updated_at: string;
};

function safeObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function safeJson(value: unknown) {
  if (typeof value !== "string") return "{}";
  try {
    return JSON.stringify(safeObject(JSON.parse(value)));
  } catch {
    return "{}";
  }
}

function publicData(serialized: string) {
  try {
    const source = safeObject(JSON.parse(serialized));
    return {
      productId: typeof source.productId === "string" ? source.productId : "",
      version: typeof source.version === "string" ? source.version : "",
      coverage: typeof source.coverage === "string" ? source.coverage : "",
      draftJson: safeJson(source.draftJson),
      analysisJson: safeJson(source.analysisJson),
    };
  } catch {
    return { productId: "", version: "", coverage: "", draftJson: "{}", analysisJson: "{}" };
  }
}

export async function GET() {
  try {
    const rows = await getDatabase()
      .prepare(`
        SELECT id, title, status, data, created_at, updated_at
        FROM records
        WHERE entity_id = 'design-camp-standard-product' AND status = '已冻结'
        ORDER BY updated_at DESC, id DESC
        LIMIT 100
      `)
      .all<PublicProductRow>();
    return Response.json({
      records: rows.results.map((row) => ({
        id: row.id,
        entityId: "design-camp-standard-product",
        title: row.title,
        status: row.status,
        data: publicData(row.data),
        projectKey: "public-showcase",
        ownerUserId: "",
        visibility: "project",
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    }, { headers: { "cache-control": "public, max-age=60, s-maxage=300" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    if (/no such table/i.test(message)) {
      return Response.json({ records: [] }, { headers: { "cache-control": "public, max-age=30" } });
    }
    return Response.json({ error: "标准户型库暂时不可用" }, { status: 500 });
  }
}
