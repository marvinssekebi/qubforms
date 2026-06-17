import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  FieldAttachment,
  FieldProperties,
  FormSettings,
  LogicAction,
  LogicConditionGroup,
  ThemeColors,
  ThemeAppearance,
} from "@qub/shared";
import { DEFAULT_THEME_APPEARANCE } from "@qub/shared";
import { users, workspaces } from "./identity";
import {
  fieldTypeEnum,
  formStatusEnum,
  themeAlignmentEnum,
  fieldSizeEnum,
  variableTypeEnum,
} from "./_shared";

export const themes = pgTable("themes", {
  id: uuid("id").defaultRandom().primaryKey(),
  // null workspaceId = built-in gallery theme.
  workspaceId: uuid("workspace_id").references(() => workspaces.id, {
    onDelete: "cascade",
  }),
  name: text("name").notNull(),
  fontFamily: text("font_family").notNull().default("Inter"),
  colors: jsonb("colors").$type<ThemeColors>().notNull(),
  backgroundImageUrl: text("background_image_url"),
  backgroundBrightness: integer("background_brightness").notNull().default(0),
  alignment: themeAlignmentEnum("alignment").notNull().default("center"),
  fieldSize: fieldSizeEnum("field_size").notNull().default("md"),
  cornerRadius: integer("corner_radius").notNull().default(8),
  appearance: jsonb("appearance")
    .$type<ThemeAppearance>()
    .notNull()
    .default(DEFAULT_THEME_APPEARANCE),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forms = pgTable(
  "forms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    status: formStatusEnum("status").notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    closeAt: timestamp("close_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    digestLastSentAt: timestamp("digest_last_sent_at", { withTimezone: true }),
    responseLimit: integer("response_limit"),
    settings: jsonb("settings").$type<FormSettings>().notNull(),
    themeId: uuid("theme_id").references(() => themes.id, { onDelete: "set null" }),
    isTemplate: boolean("is_template").notNull().default(false),
    templateCategory: text("template_category"),
    // Snapshot of structure served to the public renderer at publish time.
    publishedSnapshot: jsonb("published_snapshot"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("forms_workspace_id_idx").on(t.workspaceId),
    index("forms_slug_idx").on(t.slug),
  ],
);

export const fields = pgTable(
  "fields",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    formId: uuid("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    type: fieldTypeEnum("type").notNull(),
    title: text("title").notNull().default(""),
    description: text("description"),
    // Stable short id referenced by logic rules and answers.
    ref: text("ref").notNull(),
    required: boolean("required").notNull().default(false),
    // Fractional-index string enables O(1) reordering without renumbering.
    position: text("position").notNull(),
    properties: jsonb("properties").$type<FieldProperties>().notNull().default({}),
    attachment: jsonb("attachment").$type<FieldAttachment | null>(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("fields_form_position_idx").on(t.formId, t.position)],
);

export const welcomeScreens = pgTable("welcome_screens", {
  id: uuid("id").defaultRandom().primaryKey(),
  formId: uuid("form_id")
    .notNull()
    .references(() => forms.id, { onDelete: "cascade" })
    .unique(),
  title: text("title").notNull().default(""),
  description: text("description"),
  buttonText: text("button_text").notNull().default("Start"),
  attachment: jsonb("attachment").$type<FieldAttachment | null>(),
  properties: jsonb("properties").$type<Record<string, unknown>>().notNull().default({}),
});

export const thankyouScreens = pgTable("thankyou_screens", {
  id: uuid("id").defaultRandom().primaryKey(),
  formId: uuid("form_id")
    .notNull()
    .references(() => forms.id, { onDelete: "cascade" }),
  ref: text("ref").notNull(),
  title: text("title").notNull().default(""),
  description: text("description"),
  buttonText: text("button_text").notNull().default("Create your own"),
  attachment: jsonb("attachment").$type<FieldAttachment | null>(),
  // { showButton, buttonLink, shareIcons, autoRedirectSeconds }
  properties: jsonb("properties").$type<Record<string, unknown>>().notNull().default({}),
});

export const logicRules = pgTable("logic_rules", {
  id: uuid("id").defaultRandom().primaryKey(),
  formId: uuid("form_id")
    .notNull()
    .references(() => forms.id, { onDelete: "cascade" }),
  // null fieldRef = "after all fields" fallback rule.
  fieldRef: text("field_ref"),
  position: integer("position").notNull().default(0),
  conditions: jsonb("conditions").$type<LogicConditionGroup>().notNull(),
  actions: jsonb("actions").$type<LogicAction[]>().notNull(),
});

export const formVariables = pgTable("form_variables", {
  id: uuid("id").defaultRandom().primaryKey(),
  formId: uuid("form_id")
    .notNull()
    .references(() => forms.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: variableTypeEnum("type").notNull().default("number"),
  defaultValue: text("default_value"),
});

export const hiddenFields = pgTable("hidden_fields", {
  id: uuid("id").defaultRandom().primaryKey(),
  formId: uuid("form_id")
    .notNull()
    .references(() => forms.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
});
