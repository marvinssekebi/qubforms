import { customType } from "drizzle-orm/pg-core";
import {
  DIGEST_CADENCES,
  FIELD_SIZES,
  FIELD_TYPES,
  FORM_STATUSES,
  MEMBER_ROLES,
  RESPONSE_STATUSES,
  THEME_ALIGNMENTS,
  UPLOAD_KINDS,
  VARIABLE_TYPES,
  VIEW_EVENT_KINDS,
  WEBHOOK_DELIVERY_STATUSES,
} from "@qub/shared";
import { pgEnum } from "drizzle-orm/pg-core";

/**
 * Case-insensitive text, backed by Postgres `citext`.
 * Requires `CREATE EXTENSION citext` (handled in migrate.ts).
 */
export const citext = customType<{ data: string }>({
  dataType() {
    return "citext";
  },
});

// pgEnums are derived from the single source of truth in @qub/shared so the
// database, API, and client can never disagree on allowed values.
export const memberRoleEnum = pgEnum("member_role", MEMBER_ROLES);
export const formStatusEnum = pgEnum("form_status", FORM_STATUSES);
export const responseStatusEnum = pgEnum("response_status", RESPONSE_STATUSES);
export const viewEventKindEnum = pgEnum("view_event_kind", VIEW_EVENT_KINDS);
export const webhookDeliveryStatusEnum = pgEnum(
  "webhook_delivery_status",
  WEBHOOK_DELIVERY_STATUSES,
);
export const uploadKindEnum = pgEnum("upload_kind", UPLOAD_KINDS);
export const fieldTypeEnum = pgEnum("field_type", FIELD_TYPES);
export const variableTypeEnum = pgEnum("variable_type", VARIABLE_TYPES);
export const themeAlignmentEnum = pgEnum("theme_alignment", THEME_ALIGNMENTS);
export const fieldSizeEnum = pgEnum("field_size", FIELD_SIZES);
export const digestCadenceEnum = pgEnum("digest_cadence", DIGEST_CADENCES);
