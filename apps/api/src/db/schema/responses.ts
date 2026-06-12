import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { AnswerValue, ResponseMetadata } from "@qub/shared";
import { fields, forms } from "./forms";
import { fieldTypeEnum, responseStatusEnum, viewEventKindEnum } from "./_shared";

export const responses = pgTable(
  "responses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    formId: uuid("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    status: responseStatusEnum("status").notNull().default("partial"),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    durationSeconds: integer("duration_seconds"),
    metadata: jsonb("metadata").$type<ResponseMetadata>().notNull().default({}),
    hiddenFieldValues: jsonb("hidden_field_values")
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
    variableValues: jsonb("variable_values")
      .$type<Record<string, number | string>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("responses_form_status_submitted_idx").on(
      t.formId,
      t.status,
      t.submittedAt,
    ),
  ],
);

export const answers = pgTable(
  "answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    responseId: uuid("response_id")
      .notNull()
      .references(() => responses.id, { onDelete: "cascade" }),
    fieldId: uuid("field_id")
      .notNull()
      .references(() => fields.id, { onDelete: "cascade" }),
    fieldRef: text("field_ref").notNull(),
    type: fieldTypeEnum("type").notNull(),
    value: jsonb("value").$type<AnswerValue>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [unique("answers_response_field_unique").on(t.responseId, t.fieldId)],
);

export const formViewEvents = pgTable(
  "form_view_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    formId: uuid("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    kind: viewEventKindEnum("kind").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
    deviceType: text("device_type"),
    ipHash: text("ip_hash"),
  },
  (t) => [
    index("form_view_events_form_kind_occurred_idx").on(
      t.formId,
      t.kind,
      t.occurredAt,
    ),
  ],
);

export const responseFieldViews = pgTable(
  "response_field_views",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    responseId: uuid("response_id")
      .notNull()
      .references(() => responses.id, { onDelete: "cascade" }),
    fieldRef: text("field_ref").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("response_field_views_response_field_unique").on(t.responseId, t.fieldRef),
    index("response_field_views_response_idx").on(t.responseId),
  ],
);
