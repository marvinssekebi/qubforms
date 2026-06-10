import { and, eq } from "drizzle-orm";
import {
  byPosition,
  defaultProperties,
  parseFieldProperties,
  positionAfter,
  positionBetween,
  type CreateFieldInput,
  type EndingScreenDto,
  type FieldDto,
  type UpdateFieldInput,
  type WelcomeScreenDto,
  type WelcomeScreenInput,
  type EndingScreenInput,
} from "@qub/shared";
import { db } from "../../db/client";
import { fields, forms, thankyouScreens, welcomeScreens } from "../../db/schema/index";
import { badRequest, notFound } from "../../http/errors";
import { shortRef } from "../../lib/slug";
import { getFormForUser } from "./form.service";
import { toEndingDto, toFieldDto, toWelcomeDto } from "./serialize";

async function touchForm(formId: string) {
  await db.update(forms).set({ updatedAt: new Date() }).where(eq(forms.id, formId));
}

async function sortedFields(formId: string) {
  const rows = await db.select().from(fields).where(eq(fields.formId, formId));
  return byPosition(rows);
}

/** Compute the position string for a field inserted after `afterFieldId`. */
function positionForInsert(
  ordered: { id: string; position: string }[],
  afterFieldId: string | null,
): string {
  if (!afterFieldId) {
    const last = ordered[ordered.length - 1];
    return positionAfter(last ? last.position : null);
  }
  const idx = ordered.findIndex((f) => f.id === afterFieldId);
  if (idx === -1) {
    const last = ordered[ordered.length - 1];
    return positionAfter(last ? last.position : null);
  }
  const after = ordered[idx]!;
  const before = ordered[idx + 1];
  return positionBetween(after.position, before ? before.position : null);
}

export async function createField(
  userId: string,
  formId: string,
  input: CreateFieldInput,
): Promise<FieldDto> {
  await getFormForUser(userId, formId);
  const ordered = await sortedFields(formId);
  const position = positionForInsert(ordered, input.afterFieldId ?? null);

  const [created] = await db
    .insert(fields)
    .values({
      formId,
      type: input.type,
      title: input.title ?? "",
      ref: shortRef(),
      position,
      properties: defaultProperties(input.type),
    })
    .returning();
  await touchForm(formId);
  return toFieldDto(created!);
}

export async function updateField(
  userId: string,
  formId: string,
  fieldId: string,
  patch: UpdateFieldInput,
): Promise<FieldDto> {
  await getFormForUser(userId, formId);
  const existing = await db.query.fields.findFirst({
    where: and(eq(fields.id, fieldId), eq(fields.formId, formId)),
  });
  if (!existing) throw notFound("Field not found.");

  const next: Partial<typeof fields.$inferInsert> = { updatedAt: new Date() };
  if (patch.title !== undefined) next.title = patch.title;
  if (patch.description !== undefined) next.description = patch.description;
  if (patch.required !== undefined) next.required = patch.required;
  if (patch.attachment !== undefined) next.attachment = patch.attachment;
  if (patch.properties !== undefined) {
    // Authoritatively re-validate properties against THIS field's type schema.
    const merged = { ...existing.properties, ...patch.properties };
    try {
      next.properties = parseFieldProperties(existing.type, merged);
    } catch {
      throw badRequest("Invalid properties for this field type.");
    }
  }

  const [updated] = await db
    .update(fields)
    .set(next)
    .where(eq(fields.id, fieldId))
    .returning();
  await touchForm(formId);
  return toFieldDto(updated!);
}

export async function deleteField(
  userId: string,
  formId: string,
  fieldId: string,
): Promise<void> {
  await getFormForUser(userId, formId);
  const res = await db
    .delete(fields)
    .where(and(eq(fields.id, fieldId), eq(fields.formId, formId)))
    .returning({ id: fields.id });
  if (res.length === 0) throw notFound("Field not found.");
  await touchForm(formId);
}

export async function duplicateField(
  userId: string,
  formId: string,
  fieldId: string,
): Promise<FieldDto> {
  await getFormForUser(userId, formId);
  const ordered = await sortedFields(formId);
  const source = ordered.find((f) => f.id === fieldId);
  if (!source) throw notFound("Field not found.");
  const position = positionForInsert(ordered, fieldId);

  const [created] = await db
    .insert(fields)
    .values({
      formId,
      type: source.type,
      title: source.title,
      description: source.description,
      ref: shortRef(),
      required: source.required,
      position,
      properties: source.properties,
      attachment: source.attachment,
    })
    .returning();
  await touchForm(formId);
  return toFieldDto(created!);
}

export async function reorderField(
  userId: string,
  formId: string,
  fieldId: string,
  afterFieldId: string | null,
): Promise<FieldDto> {
  await getFormForUser(userId, formId);
  const ordered = (await sortedFields(formId)).filter((f) => f.id !== fieldId);
  const moving = await db.query.fields.findFirst({
    where: and(eq(fields.id, fieldId), eq(fields.formId, formId)),
  });
  if (!moving) throw notFound("Field not found.");
  if (afterFieldId === fieldId) throw badRequest("A field can't follow itself.");

  const position = positionForInsert(ordered, afterFieldId);
  const [updated] = await db
    .update(fields)
    .set({ position, updatedAt: new Date() })
    .where(eq(fields.id, fieldId))
    .returning();
  await touchForm(formId);
  return toFieldDto(updated!);
}

/* --------------------------- Welcome screen --------------------------- */

export async function upsertWelcomeScreen(
  userId: string,
  formId: string,
  input: WelcomeScreenInput,
): Promise<WelcomeScreenDto> {
  await getFormForUser(userId, formId);
  const existing = await db.query.welcomeScreens.findFirst({
    where: eq(welcomeScreens.formId, formId),
  });
  if (existing) {
    const [updated] = await db
      .update(welcomeScreens)
      .set({
        title: input.title ?? existing.title,
        description: input.description ?? existing.description,
        buttonText: input.buttonText ?? existing.buttonText,
        attachment: input.attachment ?? existing.attachment,
      })
      .where(eq(welcomeScreens.id, existing.id))
      .returning();
    await touchForm(formId);
    return toWelcomeDto(updated!);
  }
  const [created] = await db
    .insert(welcomeScreens)
    .values({
      formId,
      title: input.title ?? "",
      description: input.description ?? null,
      buttonText: input.buttonText ?? "Start",
      attachment: input.attachment ?? null,
    })
    .returning();
  await touchForm(formId);
  return toWelcomeDto(created!);
}

export async function deleteWelcomeScreen(userId: string, formId: string): Promise<void> {
  await getFormForUser(userId, formId);
  await db.delete(welcomeScreens).where(eq(welcomeScreens.formId, formId));
  await touchForm(formId);
}

/* ----------------------------- Endings ----------------------------- */

export async function createEnding(
  userId: string,
  formId: string,
  input: EndingScreenInput,
): Promise<EndingScreenDto> {
  await getFormForUser(userId, formId);
  const [created] = await db
    .insert(thankyouScreens)
    .values({
      formId,
      ref: shortRef(),
      title: input.title ?? "Thank you!",
      description: input.description ?? null,
      buttonText: input.buttonText ?? "Create your own",
      attachment: input.attachment ?? null,
      properties: input.properties ?? {},
    })
    .returning();
  await touchForm(formId);
  return toEndingDto(created!);
}

export async function updateEnding(
  userId: string,
  formId: string,
  endingId: string,
  input: EndingScreenInput,
): Promise<EndingScreenDto> {
  await getFormForUser(userId, formId);
  const existing = await db.query.thankyouScreens.findFirst({
    where: and(eq(thankyouScreens.id, endingId), eq(thankyouScreens.formId, formId)),
  });
  if (!existing) throw notFound("Ending not found.");
  const [updated] = await db
    .update(thankyouScreens)
    .set({
      title: input.title ?? existing.title,
      description: input.description ?? existing.description,
      buttonText: input.buttonText ?? existing.buttonText,
      attachment: input.attachment ?? existing.attachment,
      properties: input.properties
        ? { ...existing.properties, ...input.properties }
        : existing.properties,
    })
    .where(eq(thankyouScreens.id, endingId))
    .returning();
  await touchForm(formId);
  return toEndingDto(updated!);
}

export async function deleteEnding(
  userId: string,
  formId: string,
  endingId: string,
): Promise<void> {
  await getFormForUser(userId, formId);
  const count = await db
    .select({ id: thankyouScreens.id })
    .from(thankyouScreens)
    .where(eq(thankyouScreens.formId, formId));
  if (count.length <= 1) throw badRequest("A form must have at least one ending.");
  await db
    .delete(thankyouScreens)
    .where(and(eq(thankyouScreens.id, endingId), eq(thankyouScreens.formId, formId)));
  await touchForm(formId);
}
