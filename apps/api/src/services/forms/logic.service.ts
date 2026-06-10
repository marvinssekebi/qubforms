import { and, asc, eq } from "drizzle-orm";
import {
  type CreateHiddenFieldInput,
  type CreateLogicRuleInput,
  type CreateVariableInput,
  type FormVariableDto,
  type HiddenFieldDto,
  type LogicRuleDto,
  type UpdateLogicRuleInput,
  type UpdateVariableInput,
} from "@qub/shared";
import { db } from "../../db/client";
import { formVariables, forms, hiddenFields, logicRules } from "../../db/schema/index";
import { badRequest, notFound } from "../../http/errors";
import { getFormForUser } from "./form.service";
import { toHiddenFieldDto, toLogicDto, toVariableDto } from "./serialize";

async function touchForm(formId: string) {
  await db.update(forms).set({ updatedAt: new Date() }).where(eq(forms.id, formId));
}

/* ------------------------------ Logic rules ------------------------------ */

export async function listLogic(userId: string, formId: string): Promise<LogicRuleDto[]> {
  await getFormForUser(userId, formId);
  const rows = await db
    .select()
    .from(logicRules)
    .where(eq(logicRules.formId, formId))
    .orderBy(asc(logicRules.position));
  return rows.map(toLogicDto);
}

export async function createLogicRule(
  userId: string,
  formId: string,
  input: CreateLogicRuleInput,
): Promise<LogicRuleDto> {
  await getFormForUser(userId, formId);
  const [created] = await db
    .insert(logicRules)
    .values({
      formId,
      fieldRef: input.fieldRef,
      position: input.position,
      conditions: input.conditions,
      actions: input.actions,
    })
    .returning();
  await touchForm(formId);
  return toLogicDto(created!);
}

export async function updateLogicRule(
  userId: string,
  formId: string,
  ruleId: string,
  patch: UpdateLogicRuleInput,
): Promise<LogicRuleDto> {
  await getFormForUser(userId, formId);
  const existing = await db.query.logicRules.findFirst({
    where: and(eq(logicRules.id, ruleId), eq(logicRules.formId, formId)),
  });
  if (!existing) throw notFound("Logic rule not found.");
  const [updated] = await db
    .update(logicRules)
    .set({
      fieldRef: patch.fieldRef !== undefined ? patch.fieldRef : existing.fieldRef,
      position: patch.position ?? existing.position,
      conditions: patch.conditions ?? existing.conditions,
      actions: patch.actions ?? existing.actions,
    })
    .where(eq(logicRules.id, ruleId))
    .returning();
  await touchForm(formId);
  return toLogicDto(updated!);
}

export async function deleteLogicRule(
  userId: string,
  formId: string,
  ruleId: string,
): Promise<void> {
  await getFormForUser(userId, formId);
  const res = await db
    .delete(logicRules)
    .where(and(eq(logicRules.id, ruleId), eq(logicRules.formId, formId)))
    .returning({ id: logicRules.id });
  if (res.length === 0) throw notFound("Logic rule not found.");
  await touchForm(formId);
}

/* ------------------------------- Variables ------------------------------- */

export async function listVariables(
  userId: string,
  formId: string,
): Promise<FormVariableDto[]> {
  await getFormForUser(userId, formId);
  const rows = await db
    .select()
    .from(formVariables)
    .where(eq(formVariables.formId, formId))
    .orderBy(asc(formVariables.name));
  return rows.map(toVariableDto);
}

export async function createVariable(
  userId: string,
  formId: string,
  input: CreateVariableInput,
): Promise<FormVariableDto> {
  await getFormForUser(userId, formId);
  const existing = await db.query.formVariables.findFirst({
    where: and(eq(formVariables.formId, formId), eq(formVariables.name, input.name)),
  });
  if (existing) throw badRequest("A variable with that name already exists.");
  const [created] = await db
    .insert(formVariables)
    .values({
      formId,
      name: input.name,
      type: input.type,
      defaultValue: input.defaultValue,
    })
    .returning();
  await touchForm(formId);
  return toVariableDto(created!);
}

export async function updateVariable(
  userId: string,
  formId: string,
  variableId: string,
  patch: UpdateVariableInput,
): Promise<FormVariableDto> {
  await getFormForUser(userId, formId);
  const existing = await db.query.formVariables.findFirst({
    where: and(eq(formVariables.id, variableId), eq(formVariables.formId, formId)),
  });
  if (!existing) throw notFound("Variable not found.");
  if (patch.name && patch.name !== existing.name) {
    const clash = await db.query.formVariables.findFirst({
      where: and(eq(formVariables.formId, formId), eq(formVariables.name, patch.name)),
    });
    if (clash) throw badRequest("A variable with that name already exists.");
  }
  const [updated] = await db
    .update(formVariables)
    .set({
      name: patch.name ?? existing.name,
      type: patch.type ?? existing.type,
      defaultValue: patch.defaultValue !== undefined ? patch.defaultValue : existing.defaultValue,
    })
    .where(eq(formVariables.id, variableId))
    .returning();
  await touchForm(formId);
  return toVariableDto(updated!);
}

export async function deleteVariable(
  userId: string,
  formId: string,
  variableId: string,
): Promise<void> {
  await getFormForUser(userId, formId);
  const res = await db
    .delete(formVariables)
    .where(and(eq(formVariables.id, variableId), eq(formVariables.formId, formId)))
    .returning({ id: formVariables.id });
  if (res.length === 0) throw notFound("Variable not found.");
  await touchForm(formId);
}

/* ----------------------------- Hidden fields ----------------------------- */

export async function createHiddenField(
  userId: string,
  formId: string,
  input: CreateHiddenFieldInput,
): Promise<HiddenFieldDto> {
  await getFormForUser(userId, formId);
  const existing = await db.query.hiddenFields.findFirst({
    where: and(eq(hiddenFields.formId, formId), eq(hiddenFields.name, input.name)),
  });
  if (existing) throw badRequest("A hidden field with that name already exists.");
  const [created] = await db
    .insert(hiddenFields)
    .values({ formId, name: input.name })
    .returning();
  await touchForm(formId);
  return toHiddenFieldDto(created!);
}

export async function deleteHiddenField(
  userId: string,
  formId: string,
  hiddenFieldId: string,
): Promise<void> {
  await getFormForUser(userId, formId);
  const res = await db
    .delete(hiddenFields)
    .where(and(eq(hiddenFields.id, hiddenFieldId), eq(hiddenFields.formId, formId)))
    .returning({ id: hiddenFields.id });
  if (res.length === 0) throw notFound("Hidden field not found.");
  await touchForm(formId);
}
