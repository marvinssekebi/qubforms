import { and, eq, inArray, isNull, isNotNull, sql } from "drizzle-orm";
import {
  DEFAULT_FORM_SETTINGS,
  ROLE_RANK,
  formSettingsSchema,
  type CreateFormInput,
  type FormDetailDto,
  type FormSummaryDto,
  type LogicAction,
  type LogicConditionGroup,
  type MemberRole,
  type TrashedFormDto,
  type UpdateFormInput,
} from "@qub/shared";
import { db } from "../../db/client";
import {
  fields,
  formVariables,
  forms,
  hiddenFields,
  logicRules,
  responses,
  thankyouScreens,
  welcomeScreens,
} from "../../db/schema/index";
import { getMembershipRole } from "../workspace.service";
import { forbidden, notFound } from "../../http/errors";
import { shortRef, slugify } from "../../lib/slug";
import { getDefaultThemeId, getThemeById, toThemeDto } from "../theme.service";
import {
  buildStructure,
  computeHasUnpublishedChanges,
  toHiddenFieldDto,
  toLogicDto,
  toVariableDto,
  toWelcomeDto,
} from "./serialize";
import { trashExpiresAt } from "./trash-util";

type FormRow = typeof forms.$inferSelect;

/** Remap field/ending refs inside a condition tree when copying a form. */
function remapConditions(
  group: LogicConditionGroup,
  refMap: Map<string, string>,
): LogicConditionGroup {
  return {
    op: group.op,
    clauses: group.clauses.map((c) =>
      c.fieldRef ? { ...c, fieldRef: refMap.get(c.fieldRef) ?? c.fieldRef } : c,
    ),
  };
}

/** Remap jump targets inside logic actions when copying a form. */
function remapActions(actions: LogicAction[], refMap: Map<string, string>): LogicAction[] {
  return actions.map((a) =>
    a.type === "jump" ? { ...a, toRef: refMap.get(a.toRef) ?? a.toRef } : a,
  );
}

/** Load a form and the caller's role in its workspace, or throw. */
export async function getFormForUser(
  userId: string,
  formId: string,
  minRole: MemberRole = "member",
  opts: { includeTrashed?: boolean } = {},
): Promise<{ form: FormRow; role: MemberRole }> {
  const form = await db.query.forms.findFirst({ where: eq(forms.id, formId) });
  if (!form) throw notFound("Form not found.");
  // Trashed forms are invisible to every normal operation; restore/purge opt in.
  if (form.deletedAt && !opts.includeTrashed) throw notFound("Form not found.");
  const role = await getMembershipRole(userId, form.workspaceId);
  if (!role) throw forbidden("You don't have access to this form.");
  if (ROLE_RANK[role] < ROLE_RANK[minRole]) {
    throw forbidden("You don't have permission to do that.");
  }
  return { form, role };
}

/** Response counts (completed) + completion rate per form in a workspace. */
async function responseStats(formIds: string[]) {
  const stats = new Map<string, { completed: number; total: number }>();
  if (formIds.length === 0) return stats;
  const rows = await db
    .select({
      formId: responses.formId,
      status: responses.status,
      count: sql<number>`cast(count(*) as int)`,
    })
    .from(responses)
    .where(inArray(responses.formId, formIds))
    .groupBy(responses.formId, responses.status);
  for (const r of rows) {
    const s = stats.get(r.formId) ?? { completed: 0, total: 0 };
    s.total += r.count;
    if (r.status === "completed") s.completed += r.count;
    stats.set(r.formId, s);
  }
  return stats;
}

export async function listForms(workspaceId: string): Promise<FormSummaryDto[]> {
  const rows = await db
    .select()
    .from(forms)
    .where(and(eq(forms.workspaceId, workspaceId), isNull(forms.deletedAt)))
    .orderBy(sql`${forms.updatedAt} desc`);
  const stats = await responseStats(rows.map((f) => f.id));
  return rows.map((f) => {
    const s = stats.get(f.id) ?? { completed: 0, total: 0 };
    return {
      id: f.id,
      title: f.title,
      slug: f.slug,
      status: f.status,
      updatedAt: f.updatedAt.toISOString(),
      publishedAt: f.publishedAt?.toISOString() ?? null,
      responseCount: s.completed,
      completionRate: s.total > 0 ? Math.round((s.completed / s.total) * 100) : 0,
      hasUnpublishedChanges: false, // computed in detail; lists keep it cheap
    };
  });
}

async function loadFormChildren(formId: string) {
  const [fieldRows, welcome, endingRows, logicRows, variableRows, hiddenRows] =
    await Promise.all([
      db.select().from(fields).where(eq(fields.formId, formId)),
      db.query.welcomeScreens.findFirst({ where: eq(welcomeScreens.formId, formId) }),
      db.select().from(thankyouScreens).where(eq(thankyouScreens.formId, formId)),
      db.select().from(logicRules).where(eq(logicRules.formId, formId)),
      db.select().from(formVariables).where(eq(formVariables.formId, formId)),
      db.select().from(hiddenFields).where(eq(hiddenFields.formId, formId)),
    ]);
  return { fieldRows, welcome, endingRows, logicRows, variableRows, hiddenRows };
}

/** Resolve a form's full renderable structure + theme in one pass. */
async function resolveStructure(form: FormRow) {
  const { fieldRows, welcome, endingRows, logicRows, variableRows, hiddenRows } =
    await loadFormChildren(form.id);
  const themeRow = form.themeId ? await getThemeById(form.themeId) : undefined;
  const resolvedTheme = themeRow ?? (await getThemeById(await getDefaultThemeId()))!;
  const theme = toThemeDto(resolvedTheme);
  const structure = buildStructure({
    title: form.title,
    settings: form.settings,
    theme,
    fields: fieldRows,
    welcome,
    endings: endingRows,
    logic: logicRows,
    variables: variableRows,
  });
  return { structure, theme, welcome, logicRows, variableRows, hiddenRows };
}

export async function buildFormDetail(form: FormRow): Promise<FormDetailDto> {
  const { structure, theme, welcome, logicRows, variableRows, hiddenRows } =
    await resolveStructure(form);

  return {
    id: form.id,
    workspaceId: form.workspaceId,
    title: form.title,
    slug: form.slug,
    status: form.status,
    publishedAt: form.publishedAt?.toISOString() ?? null,
    closedAt: form.closedAt?.toISOString() ?? null,
    closeAt: form.closeAt?.toISOString() ?? null,
    responseLimit: form.responseLimit,
    settings: form.settings,
    themeId: form.themeId,
    theme,
    hasUnpublishedChanges: computeHasUnpublishedChanges(
      structure.hash,
      form.publishedSnapshot,
    ),
    fields: structure.fields,
    welcomeScreen: welcome ? toWelcomeDto(welcome) : null,
    endings: structure.endings,
    logic: logicRows.map(toLogicDto),
    variables: variableRows.map(toVariableDto),
    hiddenFields: hiddenRows.map(toHiddenFieldDto),
    createdAt: form.createdAt.toISOString(),
    updatedAt: form.updatedAt.toISOString(),
  };
}

export async function getFormDetail(
  userId: string,
  formId: string,
): Promise<FormDetailDto> {
  const { form } = await getFormForUser(userId, formId);
  return buildFormDetail(form);
}

async function uniqueSlug(title: string): Promise<string> {
  // slugify already appends a random suffix; collisions are astronomically rare,
  // but loop a couple times to be safe.
  for (let i = 0; i < 5; i++) {
    const slug = slugify(title);
    const existing = await db.query.forms.findFirst({ where: eq(forms.slug, slug) });
    if (!existing) return slug;
  }
  return slugify(`${title}-${Date.now()}`);
}

export async function createForm(
  workspaceId: string,
  userId: string,
  input: CreateFormInput,
): Promise<FormDetailDto> {
  if (input.fromFormId) {
    return duplicateForm(userId, input.fromFormId, workspaceId);
  }
  const themeId = await getDefaultThemeId();
  const slug = await uniqueSlug(input.title);

  const created = await db.transaction(async (tx) => {
    const [form] = await tx
      .insert(forms)
      .values({
        workspaceId,
        createdBy: userId,
        title: input.title,
        slug,
        settings: DEFAULT_FORM_SETTINGS,
        themeId,
      })
      .returning();
    // Every form starts with one default ending screen (spec §5.1).
    await tx.insert(thankyouScreens).values({
      formId: form!.id,
      ref: shortRef(),
      title: "Thank you!",
      description: "Your response has been recorded.",
    });
    return form!;
  });

  return buildFormDetail(created);
}

export async function updateForm(
  userId: string,
  formId: string,
  patch: UpdateFormInput,
): Promise<FormDetailDto> {
  const { form } = await getFormForUser(userId, formId);

  const next: Partial<typeof forms.$inferInsert> = { updatedAt: new Date() };
  if (patch.title !== undefined) next.title = patch.title;
  if (patch.themeId !== undefined) next.themeId = patch.themeId;
  if (patch.responseLimit !== undefined) next.responseLimit = patch.responseLimit;
  if (patch.closeAt !== undefined) {
    next.closeAt = patch.closeAt ? new Date(patch.closeAt) : null;
  }
  if (patch.settings !== undefined) {
    // Merge partial settings onto current, re-validating the whole object.
    next.settings = formSettingsSchema.parse({ ...form.settings, ...patch.settings });
  }

  const [updated] = await db
    .update(forms)
    .set(next)
    .where(eq(forms.id, formId))
    .returning();
  return buildFormDetail(updated!);
}

export async function deleteForm(userId: string, formId: string): Promise<void> {
  // admins+ can trash; the form moves to Trash (restorable for 30 days).
  await getFormForUser(userId, formId, "admin");
  await db.update(forms).set({ deletedAt: new Date() }).where(eq(forms.id, formId));
}

export async function listTrashedForms(workspaceId: string): Promise<TrashedFormDto[]> {
  const rows = await db
    .select({ id: forms.id, title: forms.title, deletedAt: forms.deletedAt })
    .from(forms)
    .where(and(eq(forms.workspaceId, workspaceId), isNotNull(forms.deletedAt)))
    .orderBy(sql`${forms.deletedAt} desc`);
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    deletedAt: r.deletedAt!.toISOString(),
    expiresAt: trashExpiresAt(r.deletedAt!).toISOString(),
  }));
}

export async function restoreForm(userId: string, formId: string): Promise<void> {
  const { form } = await getFormForUser(userId, formId, "admin", { includeTrashed: true });
  if (!form.deletedAt) throw notFound("Form is not in the trash.");
  await db.update(forms).set({ deletedAt: null, updatedAt: new Date() }).where(eq(forms.id, formId));
}

export async function purgeForm(userId: string, formId: string): Promise<void> {
  const { form } = await getFormForUser(userId, formId, "admin", { includeTrashed: true });
  if (!form.deletedAt) throw notFound("Form is not in the trash.");
  await db.delete(forms).where(eq(forms.id, formId)); // hard delete; cascades
}

export async function emptyTrash(workspaceId: string): Promise<void> {
  await db.delete(forms).where(and(eq(forms.workspaceId, workspaceId), isNotNull(forms.deletedAt)));
}

/**
 * Deep-copy a form (fields, screens, variables, logic, hidden fields) into a
 * workspace, regenerating refs and remapping logic to them. Shared by form
 * duplication and "use this template". The caller authorizes both ends.
 */
async function cloneForm(
  userId: string,
  source: FormRow,
  targetWorkspaceId: string,
  title: string,
): Promise<FormDetailDto> {
  const { fieldRows, welcome, endingRows, logicRows, variableRows, hiddenRows } =
    await loadFormChildren(source.id);
  const slug = await uniqueSlug(title);

  // Refs are regenerated on copy, so logic (which references refs by string)
  // must be remapped from old → new to stay wired.
  const refMap = new Map<string, string>();
  for (const f of fieldRows) refMap.set(f.ref, shortRef());

  const copy = await db.transaction(async (tx) => {
    const [newForm] = await tx
      .insert(forms)
      .values({
        workspaceId: targetWorkspaceId,
        createdBy: userId,
        title,
        slug,
        status: "draft",
        settings: source.settings,
        themeId: source.themeId,
      })
      .returning();

    if (fieldRows.length > 0) {
      await tx.insert(fields).values(
        fieldRows.map((f) => ({
          formId: newForm!.id,
          type: f.type,
          title: f.title,
          description: f.description,
          ref: refMap.get(f.ref)!,
          required: f.required,
          position: f.position,
          properties: f.properties,
          attachment: f.attachment,
        })),
      );
    }
    if (welcome) {
      await tx.insert(welcomeScreens).values({
        formId: newForm!.id,
        title: welcome.title,
        description: welcome.description,
        buttonText: welcome.buttonText,
        attachment: welcome.attachment,
        properties: welcome.properties,
      });
    }
    const endings = endingRows.length > 0 ? endingRows : [{ ref: "default", title: "Thank you!", description: null, buttonText: "Create your own", attachment: null, properties: {} }];
    for (const e of endings) {
      const newEndingRef = shortRef();
      refMap.set(e.ref, newEndingRef);
      await tx.insert(thankyouScreens).values({
        formId: newForm!.id,
        ref: newEndingRef,
        title: e.title,
        description: e.description,
        buttonText: e.buttonText,
        attachment: e.attachment,
        properties: e.properties,
      });
    }
    if (variableRows.length > 0) {
      await tx.insert(formVariables).values(
        variableRows.map((v) => ({
          formId: newForm!.id,
          name: v.name,
          type: v.type,
          defaultValue: v.defaultValue,
        })),
      );
    }
    if (logicRows.length > 0) {
      await tx.insert(logicRules).values(
        logicRows.map((r) => ({
          formId: newForm!.id,
          fieldRef: r.fieldRef ? refMap.get(r.fieldRef) ?? r.fieldRef : null,
          position: r.position,
          conditions: remapConditions(r.conditions, refMap),
          actions: remapActions(r.actions, refMap),
        })),
      );
    }
    if (hiddenRows.length > 0) {
      await tx.insert(hiddenFields).values(
        hiddenRows.map((h) => ({ formId: newForm!.id, name: h.name })),
      );
    }
    return newForm!;
  });

  return buildFormDetail(copy);
}

export async function duplicateForm(
  userId: string,
  formId: string,
  targetWorkspaceId?: string,
): Promise<FormDetailDto> {
  const { form } = await getFormForUser(userId, formId);
  const workspaceId = targetWorkspaceId ?? form.workspaceId;
  // If copying into another workspace, ensure membership there too.
  if (targetWorkspaceId && targetWorkspaceId !== form.workspaceId) {
    const role = await getMembershipRole(userId, targetWorkspaceId);
    if (!role) throw forbidden("You can't copy into that workspace.");
  }
  return cloneForm(userId, form, workspaceId, `${form.title} (copy)`);
}

/** Clone a public template form into one of the caller's workspaces (spec §4.3). */
export async function useTemplate(
  userId: string,
  templateId: string,
  targetWorkspaceId: string,
): Promise<FormDetailDto> {
  const template = await db.query.forms.findFirst({ where: eq(forms.id, templateId) });
  if (!template || !template.isTemplate) throw notFound("Template not found.");
  const role = await getMembershipRole(userId, targetWorkspaceId);
  if (!role) throw forbidden("You can't copy into that workspace.");
  return cloneForm(userId, template, targetWorkspaceId, template.title);
}

export async function publishForm(
  userId: string,
  formId: string,
): Promise<FormDetailDto> {
  const { form } = await getFormForUser(userId, formId);
  const { structure } = await resolveStructure(form);

  const [updated] = await db
    .update(forms)
    .set({
      status: "published",
      publishedAt: form.publishedAt ?? new Date(),
      closedAt: null,
      publishedSnapshot: structure,
      updatedAt: new Date(),
    })
    .where(eq(forms.id, formId))
    .returning();
  return buildFormDetail(updated!);
}

export async function closeForm(userId: string, formId: string): Promise<FormDetailDto> {
  const { form } = await getFormForUser(userId, formId);
  const [updated] = await db
    .update(forms)
    .set({ status: "closed", closedAt: new Date(), updatedAt: new Date() })
    .where(eq(forms.id, formId))
    .returning();
  return buildFormDetail(updated!);
}
