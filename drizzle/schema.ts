import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const erpRecords = sqliteTable(
  "erp_records",
  {
    moduleKey: text("module_key").notNull(),
    id: text("id").notNull(),
    position: integer("position").notNull(),
    payload: text("payload").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.moduleKey, table.id] }),
    index("erp_records_module_position_idx").on(table.moduleKey, table.position),
  ],
);

export const projectComments = sqliteTable("project_comments", {
  projectId: text("project_id").primaryKey(),
  payload: text("payload").notNull(),
});
