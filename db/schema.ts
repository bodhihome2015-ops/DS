import { sql } from "drizzle-orm";
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const records = sqliteTable(
  "records",
  {
    id: text("id").primaryKey(),
    entityId: text("entity_id").notNull(),
    title: text("title").notNull(),
    status: text("status").notNull().default("待处理"),
    data: text("data").notNull().default("{}"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("idx_records_entity_updated_at").on(
      table.entityId,
      table.updatedAt,
      table.id,
    ),
    index("idx_records_entity_status").on(table.entityId, table.status),
  ],
);
