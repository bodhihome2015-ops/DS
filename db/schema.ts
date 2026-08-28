import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const records = sqliteTable(
  "records",
  {
    id: text("id").primaryKey(),
    entityId: text("entity_id").notNull(),
    title: text("title").notNull(),
    status: text("status").notNull().default("待处理"),
    data: text("data").notNull().default("{}"),
    projectKey: text("project_key").notNull().default("business-operations"),
    ownerUserId: text("owner_user_id").notNull().default(""),
    visibility: text("visibility").notNull().default("project"),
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
    index("idx_records_project_updated_at").on(table.projectKey, table.updatedAt),
    index("idx_records_owner_updated_at").on(table.ownerUserId, table.updatedAt),
  ],
);

export const collaborationMembers = sqliteTable(
  "collaboration_members",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").unique(),
    email: text("email").notNull().unique(),
    displayName: text("display_name").notNull().default(""),
    role: text("role").notNull().default("viewer"),
    status: text("status").notNull().default("active"),
    createdByUserId: text("created_by_user_id").notNull().default(""),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
);

export const projectAccess = sqliteTable(
  "project_access",
  {
    id: text("id").primaryKey(),
    memberId: text("member_id").notNull(),
    projectKey: text("project_key").notNull(),
    accessLevel: text("access_level").notNull().default("viewer"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("idx_project_access_member_project").on(table.memberId, table.projectKey),
    index("idx_project_access_project").on(table.projectKey, table.accessLevel),
  ],
);

export const uploadedFiles = sqliteTable(
  "uploaded_files",
  {
    key: text("key").primaryKey(),
    projectKey: text("project_key").notNull(),
    ownerUserId: text("owner_user_id").notNull(),
    visibility: text("visibility").notNull().default("project"),
    name: text("name").notNull(),
    size: integer("size").notNull(),
    type: text("type").notNull(),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("idx_uploaded_files_project_created").on(table.projectKey, table.createdAt),
    index("idx_uploaded_files_owner_created").on(table.ownerUserId, table.createdAt),
  ],
);
