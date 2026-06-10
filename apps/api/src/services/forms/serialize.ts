import { createHash } from "node:crypto";
import {
  byPosition,
  type EndingScreenDto,
  type FieldDto,
  type FormVariableDto,
  type HiddenFieldDto,
  type LogicRuleDto,
  type ThemeDto,
  type WelcomeScreenDto,
} from "@qub/shared";
import type {
  fields as fieldsTable,
  formVariables,
  hiddenFields,
  logicRules,
  welcomeScreens,
  thankyouScreens,
} from "../../db/schema/index";

type FieldRow = typeof fieldsTable.$inferSelect;
type WelcomeRow = typeof welcomeScreens.$inferSelect;
type EndingRow = typeof thankyouScreens.$inferSelect;
type LogicRow = typeof logicRules.$inferSelect;
type VariableRow = typeof formVariables.$inferSelect;
type HiddenRow = typeof hiddenFields.$inferSelect;

export function toFieldDto(f: FieldRow): FieldDto {
  return {
    id: f.id,
    formId: f.formId,
    type: f.type,
    title: f.title,
    description: f.description,
    ref: f.ref,
    required: f.required,
    position: f.position,
    properties: f.properties,
    attachment: f.attachment ?? null,
  };
}

export function toWelcomeDto(w: WelcomeRow): WelcomeScreenDto {
  return {
    id: w.id,
    formId: w.formId,
    title: w.title,
    description: w.description,
    buttonText: w.buttonText,
    attachment: w.attachment ?? null,
  };
}

export function toEndingDto(e: EndingRow): EndingScreenDto {
  return {
    id: e.id,
    formId: e.formId,
    ref: e.ref,
    title: e.title,
    description: e.description,
    buttonText: e.buttonText,
    attachment: e.attachment ?? null,
    properties: e.properties as EndingScreenDto["properties"],
  };
}

export function toLogicDto(r: LogicRow): LogicRuleDto {
  return {
    id: r.id,
    formId: r.formId,
    fieldRef: r.fieldRef,
    position: r.position,
    conditions: r.conditions,
    actions: r.actions,
  };
}

export function toVariableDto(v: VariableRow): FormVariableDto {
  return {
    id: v.id,
    formId: v.formId,
    name: v.name,
    type: v.type,
    defaultValue: v.defaultValue,
  };
}

export function toHiddenFieldDto(h: HiddenRow): HiddenFieldDto {
  return { id: h.id, formId: h.formId, name: h.name };
}

/**
 * The renderable structure stored in `forms.publishedSnapshot` at publish time
 * (spec §5.3). The public renderer (Phase 3) serves this snapshot verbatim, so
 * draft edits never leak to live respondents.
 */
export interface PublishStructure {
  hash: string;
  title: string;
  settings: unknown;
  theme: ThemeDto;
  fields: FieldDto[];
  welcomeScreen: WelcomeScreenDto | null;
  endings: EndingScreenDto[];
  logic: LogicRuleDto[];
  variables: FormVariableDto[];
}

export function buildStructure(input: {
  title: string;
  settings: unknown;
  theme: ThemeDto;
  fields: FieldRow[];
  welcome: WelcomeRow | undefined;
  endings: EndingRow[];
  logic: LogicRow[];
  variables: VariableRow[];
}): PublishStructure {
  const fields = byPosition(input.fields).map(toFieldDto);
  const welcomeScreen = input.welcome ? toWelcomeDto(input.welcome) : null;
  const endings = input.endings.map(toEndingDto);
  const logic = input.logic.map(toLogicDto);
  const variables = input.variables.map(toVariableDto);
  const core = {
    title: input.title,
    settings: input.settings,
    themeId: input.theme.id,
    fields,
    welcomeScreen,
    endings,
    logic,
    variables,
  };
  const hash = createHash("sha1").update(JSON.stringify(core)).digest("hex");
  return {
    hash,
    title: input.title,
    settings: input.settings,
    theme: input.theme,
    fields,
    welcomeScreen,
    endings,
    logic,
    variables,
  };
}

/** Whether current structure differs from the published snapshot. */
export function computeHasUnpublishedChanges(
  currentHash: string,
  snapshot: unknown,
): boolean {
  if (!snapshot || typeof snapshot !== "object") return false;
  const snapHash = (snapshot as { hash?: string }).hash;
  return typeof snapHash === "string" && snapHash !== currentHash;
}
