import { and, eq, isNull, sql } from "drizzle-orm";
import {
  runFlow,
  validateAnswer,
  type AnswerEntry,
  type AnswerValue,
  type FieldDto,
  type FlowInput,
  type PublicFormDto,
  type PublicFormResult,
  type StartResponseInput,
  type SubmitResponseResult,
} from "@qub/shared";
import { db } from "../db/client";
import {
  answers,
  fields as fieldsTable,
  formViewEvents,
  forms,
  hiddenFields as hiddenFieldsTable,
  responseFieldViews,
  responses,
} from "../db/schema/index";
import type { PublishStructure } from "./forms/serialize";
import { badRequest, notFound } from "../http/errors";
import { hashIp } from "../lib/crypto";
import { logger } from "../lib/logger";
import { emitResponseNew } from "../lib/realtime";
import {
  enqueueForResponse,
  type SubmissionPayload,
} from "./integrations/webhook.service";
import { sendSubmissionNotifications } from "./integrations/notify.service";

type FormRow = typeof forms.$inferSelect;

interface PublicCtx {
  userAgent?: string;
  ip?: string;
  deviceType?: "desktop" | "mobile" | "tablet";
  referer?: string;
}

async function findPublishedForm(slug: string): Promise<FormRow> {
  const form = await db.query.forms.findFirst({
    where: and(eq(forms.slug, slug), isNull(forms.deletedAt)),
  });
  // Draft/missing/trashed forms are 404 to the public (no information leak).
  if (!form || form.status === "draft") throw notFound("Form not found.");
  return form;
}

async function completedCount(formId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`cast(count(*) as int)` })
    .from(responses)
    .where(and(eq(responses.formId, formId), eq(responses.status, "completed")));
  return row?.n ?? 0;
}

function snapshotOf(form: FormRow): PublishStructure {
  // Published forms always have a snapshot; fall back defensively.
  return form.publishedSnapshot as PublishStructure;
}

export async function getPublicForm(slug: string): Promise<PublicFormResult> {
  const form = await findPublishedForm(slug);
  if (form.status === "closed") return { state: "closed" };

  const snapshot = snapshotOf(form);
  if (!snapshot) throw notFound("Form not found.");

  if (form.responseLimit != null) {
    const count = await completedCount(form.id);
    if (count >= form.responseLimit) return { state: "limit_reached" };
  }

  const hidden = await db
    .select({ name: hiddenFieldsTable.name })
    .from(hiddenFieldsTable)
    .where(eq(hiddenFieldsTable.formId, form.id));

  const dto: PublicFormDto = {
    id: form.id,
    slug: form.slug,
    title: snapshot.title,
    settings: form.settings,
    theme: snapshot.theme,
    fields: snapshot.fields,
    welcomeScreen: snapshot.welcomeScreen,
    endings: snapshot.endings,
    logic: snapshot.logic ?? [],
    variables: snapshot.variables ?? [],
    hiddenFields: hidden.map((h) => h.name),
  };
  return { state: "ok", form: dto };
}

/** Guard: form must be published and open for new responses. */
async function assertOpen(form: FormRow) {
  if (form.status !== "published") throw notFound("Form not found.");
  if (form.responseLimit != null) {
    const count = await completedCount(form.id);
    if (count >= form.responseLimit) throw badRequest("This form is no longer accepting responses.");
  }
}

export async function startResponse(
  slug: string,
  input: StartResponseInput,
  ctx: PublicCtx,
): Promise<{ responseId: string }> {
  const form = await findPublishedForm(slug);
  await assertOpen(form);

  const [created] = await db
    .insert(responses)
    .values({
      formId: form.id,
      status: "partial",
      hiddenFieldValues: input.hiddenFields,
      metadata: {
        userAgent: ctx.userAgent,
        deviceType: ctx.deviceType,
        referer: ctx.referer,
        ipHash: ctx.ip ? hashIp(ctx.ip) : undefined,
      },
    })
    .returning({ id: responses.id });
  return { responseId: created!.id };
}

/** Resolve field rows for a form keyed by ref. */
async function fieldsByRef(formId: string): Promise<Map<string, FieldDto & { id: string }>> {
  const rows = await db.select().from(fieldsTable).where(eq(fieldsTable.formId, formId));
  const map = new Map<string, FieldDto & { id: string }>();
  for (const f of rows) {
    map.set(f.ref, {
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
    });
  }
  return map;
}

async function getPartialResponse(responseId: string) {
  const response = await db.query.responses.findFirst({ where: eq(responses.id, responseId) });
  if (!response) throw notFound("Response not found.");
  return response;
}

/** Upsert a batch of answers for a response (partial saves, debounced). */
async function upsertAnswers(
  responseId: string,
  formId: string,
  entries: AnswerEntry[],
) {
  if (entries.length === 0) return;
  const refMap = await fieldsByRef(formId);
  for (const entry of entries) {
    const field = refMap.get(entry.fieldRef);
    if (!field) continue; // field removed since publish — ignore
    await db
      .insert(answers)
      .values({
        responseId,
        fieldId: field.id,
        fieldRef: field.ref,
        type: field.type,
        value: entry.value,
      })
      .onConflictDoUpdate({
        target: [answers.responseId, answers.fieldId],
        set: { value: entry.value },
      });
  }
}

export async function patchAnswers(responseId: string, entries: AnswerEntry[]): Promise<void> {
  const response = await getPartialResponse(responseId);
  if (response.status === "completed") throw badRequest("This response is already submitted.");
  await upsertAnswers(responseId, response.formId, entries);
}

export async function submitResponse(
  responseId: string,
  input: { answers: AnswerEntry[]; variableValues?: Record<string, number | string>; durationSeconds?: number },
): Promise<SubmitResponseResult> {
  const response = await getPartialResponse(responseId);
  if (response.status === "completed") throw badRequest("This response is already submitted.");

  const form = await db.query.forms.findFirst({
    where: and(eq(forms.id, response.formId), isNull(forms.deletedAt)),
  });
  if (!form) throw notFound("Form not found.");

  const refMap = await fieldsByRef(response.formId);
  const provided = new Map(input.answers.map((a) => [a.fieldRef, a.value]));

  // Authoritatively replay the logic engine over the published snapshot to
  // resolve the visited path, final variables, and ending (spec §5.2, §10).
  const flow = evaluateFlow(form, provided);
  const visited = new Set(flow.path);

  // Validate every collecting field; only enforce `required` on questions the
  // logic path actually reached — skipped questions can't be required.
  for (const field of refMap.values()) {
    const value = provided.get(field.ref) ?? null;
    const required = field.required && visited.has(field.ref);
    const result = validateAnswer(field.type, field.properties, required, value);
    if (!result.ok) {
      throw badRequest(`"${field.title || field.type}": ${result.message}`);
    }
  }

  const endingRef = flow.endingRef;

  await db.transaction(async (tx) => {
    // Persist all answers, finalize the response, and record a submit event.
    for (const entry of input.answers) {
      const field = refMap.get(entry.fieldRef);
      if (!field) continue;
      await tx
        .insert(answers)
        .values({
          responseId,
          fieldId: field.id,
          fieldRef: field.ref,
          type: field.type,
          value: entry.value,
        })
        .onConflictDoUpdate({
          target: [answers.responseId, answers.fieldId],
          set: { value: entry.value },
        });
    }
    await tx
      .update(responses)
      .set({
        status: "completed",
        submittedAt: new Date(),
        durationSeconds: input.durationSeconds ?? null,
        // Authoritative variable state, recomputed server-side — never trust the
        // client's `input.variableValues`.
        variableValues: flow.variables,
      })
      .where(eq(responses.id, responseId));
    await tx.insert(formViewEvents).values({ formId: form.id, kind: "submit" });
  });

  const submittedAt = new Date();
  const sub: SubmissionPayload = {
    responseId,
    submittedAt: submittedAt.toISOString(),
    durationSeconds: input.durationSeconds ?? null,
    answers: Object.fromEntries(input.answers.map((a) => [a.fieldRef, a.value])),
    hiddenFieldValues: response.hiddenFieldValues,
    variableValues: flow.variables,
    metadata: response.metadata,
  };

  // Push the completed response to any open Results pages (spec §7 live updates).
  emitResponseNew(form.id, {
    id: responseId,
    status: "completed",
    startedAt: response.startedAt.toISOString(),
    submittedAt: sub.submittedAt,
    durationSeconds: sub.durationSeconds,
    answers: sub.answers,
    hiddenFieldValues: sub.hiddenFieldValues,
    variableValues: sub.variableValues,
    metadata: sub.metadata,
  });

  // Fire webhooks + email notifications without blocking the respondent (§5.5/§5.6).
  const snapshot = form.publishedSnapshot as PublishStructure | null;
  const notifyFields = (snapshot?.fields ?? []).map((f) => ({
    ref: f.ref,
    title: f.title,
    type: f.type,
  }));
  void enqueueForResponse(form, sub).catch((err) =>
    logger.error({ err }, "webhook enqueue failed"),
  );
  void sendSubmissionNotifications(form, sub, notifyFields).catch((err) =>
    logger.error({ err }, "submission notifications failed"),
  );

  return {
    endingRef,
    redirectUrl: form.settings.redirectUrl ?? null,
  };
}

/**
 * Run the shared logic engine over the form's published snapshot for a given
 * answer set, yielding the visited path, final variables, and ending ref.
 */
function evaluateFlow(form: FormRow, provided: Map<string, AnswerValue>) {
  const snapshot = form.publishedSnapshot as PublishStructure | null;
  const fields = snapshot?.fields ?? [];
  const input: FlowInput = {
    fields: fields.map((f) => ({ ref: f.ref, type: f.type, position: f.position })),
    rules: (snapshot?.logic ?? []).map((r) => ({
      fieldRef: r.fieldRef,
      position: r.position,
      conditions: r.conditions,
      actions: r.actions,
    })),
    variables: (snapshot?.variables ?? []).map((v) => ({
      name: v.name,
      type: v.type,
      defaultValue: v.defaultValue,
    })),
    endingRefs: (snapshot?.endings ?? []).map((e) => e.ref),
  };
  return runFlow(input, provided);
}

export async function recordEvent(
  slug: string,
  kind: "view" | "start" | "submit",
  ctx: PublicCtx,
): Promise<void> {
  const form = await db.query.forms.findFirst({
    where: and(eq(forms.slug, slug), isNull(forms.deletedAt)),
    columns: { id: true, status: true },
  });
  if (!form || form.status === "draft") return; // silently ignore
  await db.insert(formViewEvents).values({
    formId: form.id,
    kind,
    deviceType: ctx.deviceType ?? null,
    ipHash: ctx.ip ? hashIp(ctx.ip) : null,
  });
}

/**
 * Record which questions a response reached (spec: drop-off analytics). Idempotent
 * per (response, field) via the unique constraint. Silently ignores an unknown
 * responseId so a late beacon after cleanup never errors. Accepts reach even on a
 * completed response — the final pagehide beacon may arrive after submit.
 */
export async function recordFieldViews(
  responseId: string,
  fieldRefs: string[],
): Promise<void> {
  if (fieldRefs.length === 0) return;
  const exists = await db.query.responses.findFirst({
    where: eq(responses.id, responseId),
    columns: { id: true },
  });
  if (!exists) return;
  const unique = [...new Set(fieldRefs)];
  await db
    .insert(responseFieldViews)
    .values(unique.map((fieldRef) => ({ responseId, fieldRef })))
    .onConflictDoNothing();
}

/** Cleanup of stale partial responses (used by the cron job in later phases). */
export async function deleteIncompleteOlderThan(cutoff: Date): Promise<void> {
  await db
    .delete(responses)
    .where(and(eq(responses.status, "partial"), sql`${responses.startedAt} < ${cutoff.toISOString()}`));
}
