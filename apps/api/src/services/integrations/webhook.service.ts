import { and, asc, desc, eq, lte, or, sql } from "drizzle-orm";
import type {
  AnswerValue,
  CreateWebhookInput,
  ResponseMetadata,
  UpdateWebhookInput,
  WebhookDeliveryDto,
  WebhookDto,
} from "@qub/shared";
import { db } from "../../db/client";
import { forms, webhookDeliveries, webhooks } from "../../db/schema/index";
import { badRequest, notFound } from "../../http/errors";
import { generateToken, hmacSign } from "../../lib/crypto";
import { logger } from "../../lib/logger";
import { getFormForUser } from "../forms/form.service";

type WebhookRow = typeof webhooks.$inferSelect;
type DeliveryRow = typeof webhookDeliveries.$inferSelect;
type FormRow = typeof forms.$inferSelect;

// Exponential backoff between retries (spec §3 webhook_deliveries): 1m, 5m,
// 30m, 2h, 8h. After the last attempt the delivery stays `failed`.
const BACKOFF_MINUTES = [1, 5, 30, 120, 480];
const MAX_ATTEMPTS = BACKOFF_MINUTES.length + 1;
const DELIVERY_TIMEOUT_MS = 10_000;

function toWebhookDto(w: WebhookRow): WebhookDto {
  return {
    id: w.id,
    formId: w.formId,
    url: w.url,
    secret: w.secret,
    enabled: w.enabled,
    createdAt: w.createdAt.toISOString(),
  };
}

function toDeliveryDto(d: DeliveryRow): WebhookDeliveryDto {
  return {
    id: d.id,
    webhookId: d.webhookId,
    responseId: d.responseId,
    status: d.status,
    attempts: d.attempts,
    lastAttemptAt: d.lastAttemptAt?.toISOString() ?? null,
    nextAttemptAt: d.nextAttemptAt?.toISOString() ?? null,
    responseCode: d.responseCode,
    createdAt: d.createdAt.toISOString(),
  };
}

/* --------------------------------- CRUD --------------------------------- */

export async function listWebhooks(userId: string, formId: string): Promise<WebhookDto[]> {
  await getFormForUser(userId, formId);
  const rows = await db
    .select()
    .from(webhooks)
    .where(eq(webhooks.formId, formId))
    .orderBy(asc(webhooks.createdAt));
  return rows.map(toWebhookDto);
}

export async function createWebhook(
  userId: string,
  formId: string,
  input: CreateWebhookInput,
): Promise<WebhookDto> {
  await getFormForUser(userId, formId);
  const [created] = await db
    .insert(webhooks)
    .values({ formId, url: input.url, enabled: input.enabled, secret: generateToken(24) })
    .returning();
  return toWebhookDto(created!);
}

export async function updateWebhook(
  userId: string,
  formId: string,
  webhookId: string,
  patch: UpdateWebhookInput,
): Promise<WebhookDto> {
  await getFormForUser(userId, formId);
  const existing = await db.query.webhooks.findFirst({
    where: and(eq(webhooks.id, webhookId), eq(webhooks.formId, formId)),
  });
  if (!existing) throw notFound("Webhook not found.");
  const [updated] = await db
    .update(webhooks)
    .set({ url: patch.url ?? existing.url, enabled: patch.enabled ?? existing.enabled })
    .where(eq(webhooks.id, webhookId))
    .returning();
  return toWebhookDto(updated!);
}

export async function deleteWebhook(
  userId: string,
  formId: string,
  webhookId: string,
): Promise<void> {
  await getFormForUser(userId, formId);
  const res = await db
    .delete(webhooks)
    .where(and(eq(webhooks.id, webhookId), eq(webhooks.formId, formId)))
    .returning({ id: webhooks.id });
  if (res.length === 0) throw notFound("Webhook not found.");
}

export async function listDeliveries(
  userId: string,
  formId: string,
  webhookId: string,
): Promise<WebhookDeliveryDto[]> {
  await getFormForUser(userId, formId);
  const hook = await db.query.webhooks.findFirst({
    where: and(eq(webhooks.id, webhookId), eq(webhooks.formId, formId)),
  });
  if (!hook) throw notFound("Webhook not found.");
  const rows = await db
    .select()
    .from(webhookDeliveries)
    .where(eq(webhookDeliveries.webhookId, webhookId))
    .orderBy(desc(webhookDeliveries.createdAt))
    .limit(50);
  return rows.map(toDeliveryDto);
}

/* ------------------------------- Payloads ------------------------------- */

export interface SubmissionPayload {
  responseId: string;
  submittedAt: string;
  durationSeconds: number | null;
  answers: Record<string, AnswerValue>;
  hiddenFieldValues: Record<string, string>;
  variableValues: Record<string, number | string>;
  metadata: ResponseMetadata;
}

function buildPayload(form: FormRow, sub: SubmissionPayload, event: string) {
  return {
    event,
    createdAt: new Date().toISOString(),
    form: { id: form.id, slug: form.slug, title: form.title },
    response: {
      id: sub.responseId,
      submittedAt: sub.submittedAt,
      durationSeconds: sub.durationSeconds,
    },
    answers: sub.answers,
    hiddenFields: sub.hiddenFieldValues,
    variables: sub.variableValues,
    metadata: sub.metadata,
  };
}

function samplePayload(): SubmissionPayload {
  return {
    responseId: "00000000-0000-0000-0000-000000000000",
    submittedAt: new Date().toISOString(),
    durationSeconds: 42,
    answers: {},
    hiddenFieldValues: {},
    variableValues: {},
    metadata: { deviceType: "desktop" },
  };
}

/* ------------------------------ Delivery ------------------------------- */

/** Send one delivery and record the outcome + next retry time. */
async function attemptDelivery(deliveryId: string): Promise<void> {
  const delivery = await db.query.webhookDeliveries.findFirst({
    where: eq(webhookDeliveries.id, deliveryId),
  });
  if (!delivery || delivery.status === "success") return;
  const hook = await db.query.webhooks.findFirst({ where: eq(webhooks.id, delivery.webhookId) });
  if (!hook) return;

  const body = JSON.stringify(delivery.payload);
  const attempts = delivery.attempts + 1;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DELIVERY_TIMEOUT_MS);

  let ok = false;
  let responseCode: number | null = null;
  try {
    const res = await fetch(hook.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Qub-Signature": hmacSign(body, hook.secret),
        "User-Agent": "Qub-Forms-Webhooks/1.0",
      },
      body,
      signal: controller.signal,
    });
    responseCode = res.status;
    ok = res.status >= 200 && res.status < 300;
  } catch (err) {
    logger.warn({ err, webhookId: hook.id }, "webhook delivery failed");
  } finally {
    clearTimeout(timer);
  }

  const giveUp = !ok && attempts >= MAX_ATTEMPTS;
  const nextAttemptAt =
    ok || giveUp ? null : new Date(Date.now() + BACKOFF_MINUTES[attempts - 1]! * 60_000);

  await db
    .update(webhookDeliveries)
    .set({
      status: ok ? "success" : "failed",
      attempts,
      lastAttemptAt: new Date(),
      nextAttemptAt,
      responseCode,
    })
    .where(eq(webhookDeliveries.id, deliveryId));
}

/** Enqueue + immediately attempt a delivery for each enabled webhook. */
export async function enqueueForResponse(form: FormRow, sub: SubmissionPayload): Promise<void> {
  const hooks = await db
    .select()
    .from(webhooks)
    .where(and(eq(webhooks.formId, form.id), eq(webhooks.enabled, true)));
  if (hooks.length === 0) return;

  for (const hook of hooks) {
    const [created] = await db
      .insert(webhookDeliveries)
      .values({
        webhookId: hook.id,
        responseId: sub.responseId,
        status: "pending",
        payload: buildPayload(form, sub, "form_response"),
      })
      .returning({ id: webhookDeliveries.id });
    void attemptDelivery(created!.id).catch((err) =>
      logger.error({ err }, "webhook attempt error"),
    );
  }
}

/** "Send test request" — deliver a sample payload now and return the record. */
export async function testWebhook(
  userId: string,
  formId: string,
  webhookId: string,
): Promise<WebhookDeliveryDto> {
  const { form } = await getFormForUser(userId, formId);
  const hook = await db.query.webhooks.findFirst({
    where: and(eq(webhooks.id, webhookId), eq(webhooks.formId, formId)),
  });
  if (!hook) throw notFound("Webhook not found.");

  const [created] = await db
    .insert(webhookDeliveries)
    .values({
      webhookId: hook.id,
      responseId: null,
      status: "pending",
      payload: buildPayload(form, samplePayload(), "ping"),
    })
    .returning();
  await attemptDelivery(created!.id);
  const refreshed = await db.query.webhookDeliveries.findFirst({
    where: eq(webhookDeliveries.id, created!.id),
  });
  return toDeliveryDto(refreshed!);
}

export async function retryDelivery(
  userId: string,
  formId: string,
  deliveryId: string,
): Promise<WebhookDeliveryDto> {
  await getFormForUser(userId, formId);
  const delivery = await db.query.webhookDeliveries.findFirst({
    where: eq(webhookDeliveries.id, deliveryId),
  });
  if (!delivery) throw notFound("Delivery not found.");
  // Ensure the delivery belongs to a webhook on this form.
  const hook = await db.query.webhooks.findFirst({
    where: and(eq(webhooks.id, delivery.webhookId), eq(webhooks.formId, formId)),
  });
  if (!hook) throw badRequest("Delivery does not belong to this form.");

  await attemptDelivery(deliveryId);
  const refreshed = await db.query.webhookDeliveries.findFirst({
    where: eq(webhookDeliveries.id, deliveryId),
  });
  return toDeliveryDto(refreshed!);
}

/** Cron: retry every failed delivery whose backoff window has elapsed. */
export async function processDueDeliveries(): Promise<void> {
  const due = await db
    .select({ id: webhookDeliveries.id })
    .from(webhookDeliveries)
    .where(
      and(
        or(eq(webhookDeliveries.status, "pending"), eq(webhookDeliveries.status, "failed")),
        lte(webhookDeliveries.nextAttemptAt, new Date()),
        sql`${webhookDeliveries.attempts} < ${MAX_ATTEMPTS}`,
      ),
    )
    .limit(100);
  for (const d of due) {
    await attemptDelivery(d.id).catch((err) => logger.error({ err }, "retry error"));
  }
}
