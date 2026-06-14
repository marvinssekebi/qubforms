import { and, eq, gt, isNull, lte, ne, or, sql } from "drizzle-orm";
import { env } from "../../env";
import { logger } from "../../lib/logger";
import { db } from "../../db/client";
import { forms, responses, users, workspaces } from "../../db/schema/index";
import {
  type ActiveCadence,
  currentWindow,
  isDue,
  previousWindow,
} from "./schedule";
import { sendDigestEmail, type DigestFormStat } from "../email/digest-email";

interface RunResult {
  sent: number;
  skipped: number;
  failed: number;
}

/** Count completed responses whose submitted_at is in (start, end]. */
async function countCompleted(formId: string, start: Date, end: Date): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`cast(count(*) as int)` })
    .from(responses)
    .where(
      and(
        eq(responses.formId, formId),
        eq(responses.status, "completed"),
        gt(responses.submittedAt, start),
        lte(responses.submittedAt, end),
      ),
    );
  return row?.n ?? 0;
}

/** Count responses started in (start, end]. */
async function countStarted(formId: string, start: Date, end: Date): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`cast(count(*) as int)` })
    .from(responses)
    .where(
      and(
        eq(responses.formId, formId),
        gt(responses.startedAt, start),
        lte(responses.startedAt, end),
      ),
    );
  return row?.n ?? 0;
}

async function buildStat(
  formId: string,
  title: string,
  cadence: ActiveCadence,
  now: Date,
  lastSentAt: Date | null,
): Promise<DigestFormStat> {
  const cur = currentWindow(cadence, now, lastSentAt);
  const prev = previousWindow(cadence, now, lastSentAt);
  const [completed, started, prevCompleted] = await Promise.all([
    countCompleted(formId, cur.start, cur.end),
    countStarted(formId, cur.start, cur.end),
    countCompleted(formId, prev.start, prev.end),
  ]);
  const completionRate = started > 0 ? completed / started : null;
  const trendPct =
    prevCompleted > 0 ? ((completed - prevCompleted) / prevCompleted) * 100 : null;
  return { formId, title, responses: completed, completionRate, trendPct };
}

/** Owner email for a workspace. */
async function ownerEmail(ownerId: string): Promise<string | null> {
  const u = await db.query.users.findFirst({
    where: eq(users.id, ownerId),
    columns: { email: true },
  });
  return u?.email ?? null;
}

async function sendWorkspaceDigest(
  ws: typeof workspaces.$inferSelect,
  now: Date,
): Promise<void> {
  const to = await ownerEmail(ws.ownerId);
  if (!to) {
    logger.warn({ workspaceId: ws.id }, "digest skipped: owner has no email");
    return;
  }
  // Forms in the roll-up: digestCadence "inherit" OR key absent (older rows).
  const rollupForms = await db
    .select({ id: forms.id, title: forms.title })
    .from(forms)
    .where(
      and(
        eq(forms.workspaceId, ws.id),
        isNull(forms.deletedAt),
        or(
          sql`${forms.settings}->>'digestCadence' = 'inherit'`,
          sql`${forms.settings}->>'digestCadence' IS NULL`,
        ),
      ),
    );
  const cadence = ws.digestCadence as ActiveCadence;
  const stats = await Promise.all(
    rollupForms.map((f) => buildStat(f.id, f.title, cadence, now, ws.digestLastSentAt)),
  );
  await sendDigestEmail({
    to,
    cadence,
    scopeLabel: ws.name,
    shareUrl: `${env.WEB_ORIGIN}/`,
    stats,
  });
  await db
    .update(workspaces)
    .set({ digestLastSentAt: now })
    .where(eq(workspaces.id, ws.id));
}

async function sendFormDigest(
  form: { id: string; title: string; workspaceId: string; cadence: ActiveCadence; lastSentAt: Date | null },
  now: Date,
): Promise<void> {
  const ws = await db.query.workspaces.findFirst({
    where: eq(workspaces.id, form.workspaceId),
    columns: { ownerId: true },
  });
  if (!ws) return;
  const to = await ownerEmail(ws.ownerId);
  if (!to) {
    logger.warn({ formId: form.id }, "form digest skipped: owner has no email");
    return;
  }
  const stat = await buildStat(form.id, form.title, form.cadence, now, form.lastSentAt);
  await sendDigestEmail({
    to,
    cadence: form.cadence,
    scopeLabel: form.title,
    shareUrl: `${env.WEB_ORIGIN}/form/${form.id}/results?view=responses`,
    stats: [stat],
  });
  await db.update(forms).set({ digestLastSentAt: now }).where(eq(forms.id, form.id));
}

/**
 * Entry point for the daily cron. Each scope is isolated: one failure is logged
 * and counted, never thrown, so it can't abort the rest. The watermark advances
 * only after a confirmed send (inside the per-scope functions above).
 */
export async function runDigests(now: Date = new Date()): Promise<RunResult> {
  const result: RunResult = { sent: 0, skipped: 0, failed: 0 };

  // 1. Workspace roll-ups.
  const wsRows = await db.select().from(workspaces).where(ne(workspaces.digestCadence, "off"));
  for (const ws of wsRows) {
    if (!isDue(ws.digestCadence as ActiveCadence, now, ws.digestLastSentAt)) {
      result.skipped += 1;
      continue;
    }
    try {
      await sendWorkspaceDigest(ws, now);
      result.sent += 1;
    } catch (err) {
      result.failed += 1;
      logger.error({ err, workspaceId: ws.id }, "workspace digest failed");
    }
  }

  // 2. Per-form digests (own cadence: daily|weekly|monthly).
  const formRows = await db
    .select({
      id: forms.id,
      title: forms.title,
      workspaceId: forms.workspaceId,
      cadence: sql<ActiveCadence>`${forms.settings}->>'digestCadence'`,
      lastSentAt: forms.digestLastSentAt,
    })
    .from(forms)
    .where(
      and(
        isNull(forms.deletedAt),
        sql`${forms.settings}->>'digestCadence' IN ('daily','weekly','monthly')`,
      ),
    );
  for (const f of formRows) {
    if (!isDue(f.cadence, now, f.lastSentAt)) {
      result.skipped += 1;
      continue;
    }
    try {
      await sendFormDigest(f, now);
      result.sent += 1;
    } catch (err) {
      result.failed += 1;
      logger.error({ err, formId: f.id }, "form digest failed");
    }
  }

  logger.info(result, "digest run complete");
  return result;
}
