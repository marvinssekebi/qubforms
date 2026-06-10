import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { forms } from "./forms";
import { responses } from "./responses";
import { workspaces } from "./identity";
import { uploadKindEnum } from "./_shared";

export const uploads = pgTable("uploads", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id, {
    onDelete: "set null",
  }),
  formId: uuid("form_id").references(() => forms.id, { onDelete: "set null" }),
  responseId: uuid("response_id").references(() => responses.id, {
    onDelete: "set null",
  }),
  kind: uploadKindEnum("kind").notNull(),
  path: text("path").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
