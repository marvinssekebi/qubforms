# Scheduled Email Digests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver periodic (daily/weekly/monthly) email digests of form-response activity to workspace owners, with a workspace roll-up plus per-form cadence overrides.

**Architecture:** A single daily `node-cron` job calls `runDigests()`. A pure, unit-tested scheduling engine decides which workspace/form scopes are "due" today and computes the reporting windows. The orchestration service counts responses (off the existing `(form_id, status, submitted_at)` index), composes a branded email via the existing email service, and advances a `last_sent_at` watermark only on a confirmed send. Workspace cadence is a column on `workspaces`; per-form cadence rides the existing `form.settings` JSONB.

**Tech Stack:** TypeScript, Express 5, Drizzle ORM + PostgreSQL 16, node-cron, Zod, Vitest (new), React 19 (settings UI).

**Spec:** `docs/superpowers/specs/2026-06-10-scheduled-digests-design.md`

---

## File Structure

**New files:**
- `apps/api/src/services/digest/schedule.ts` — pure scheduling engine (`isDue`, `currentWindow`, `previousWindow`). No I/O.
- `apps/api/src/services/digest/schedule.test.ts` — Vitest unit tests for the engine.
- `apps/api/src/services/digest/digest.service.ts` — orchestration: gather scopes, count responses, send, advance watermark.
- `apps/api/src/services/email/digest-email.ts` — `sendDigestEmail()` + HTML/text composition.
- `apps/api/src/scripts/run-digests.ts` — manual verification harness (`tsx src/scripts/run-digests.ts [ISO-date]`).
- `apps/api/vitest.config.ts` — Vitest config.

**Modified files:**
- `packages/shared/src/constants.ts` — `DIGEST_CADENCES`, `FORM_DIGEST_CADENCES` + types.
- `packages/shared/src/schemas/form-settings.ts` — `digestCadence` field on `formSettingsSchema`.
- `packages/shared/src/schemas/workspace.ts` — `digestCadence` on `updateWorkspaceSchema`.
- `packages/shared/src/dto.ts` — `digestCadence` on `WorkspaceDetailDto`.
- `apps/api/src/db/schema/_shared.ts` — `digestCadenceEnum` pg enum.
- `apps/api/src/db/schema/identity.ts` — `workspaces.digestCadence`, `workspaces.digestLastSentAt`.
- `apps/api/src/db/schema/forms.ts` — `forms.digestLastSentAt`.
- `apps/api/src/services/workspace.service.ts` — accept/return `digestCadence`.
- `apps/api/src/controllers/workspace.controller.ts` — pass `digestCadence` through.
- `apps/api/src/services/scheduler.ts` — add the daily cron job.
- `apps/api/src/services/email/index.ts` — re-export `sendDigestEmail`.
- `apps/api/package.json` — Vitest devDeps + `test` script.
- `apps/web/src/features/settings/api.ts` + `hooks.ts` — workspace digest update.
- `apps/web/src/routes/_app.settings.workspace.tsx` — workspace cadence `<select>`.
- `apps/web/src/features/builder/FormSettingsDialog.tsx` — per-form cadence `<select>`.

---

## Task 1: Shared cadence constants and types

**Files:**
- Modify: `packages/shared/src/constants.ts`

- [ ] **Step 1: Add the cadence constants and types**

Append to `packages/shared/src/constants.ts`:

```ts
/** Email-digest cadence at the workspace level (spec §digest). */
export const DIGEST_CADENCES = ["off", "daily", "weekly", "monthly"] as const;
export type DigestCadence = (typeof DIGEST_CADENCES)[number];

/** Form-level cadence adds `inherit` (use the workspace roll-up). */
export const FORM_DIGEST_CADENCES = ["inherit", ...DIGEST_CADENCES] as const;
export type FormDigestCadence = (typeof FORM_DIGEST_CADENCES)[number];
```

- [ ] **Step 2: Verify it is exported**

`constants.ts` is re-exported by `packages/shared/src/index.ts` (existing `export * from "./constants"`). Confirm with:

Run: `cd packages/shared && npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 3: Commit**

```bash
git add packages/shared/src/constants.ts
git commit -m "feat(shared): add digest cadence constants and types"
```

---

## Task 2: Form-settings schema gains `digestCadence`

**Files:**
- Modify: `packages/shared/src/schemas/form-settings.ts`

- [ ] **Step 1: Add the field to `formSettingsSchema`**

In `packages/shared/src/schemas/form-settings.ts`, add the import and the field. Change the import line at the top:

```ts
import { z } from "zod";
import { FORM_DIGEST_CADENCES, PROGRESS_STYLES } from "../constants";
```

Inside `formSettingsSchema`, add this line just after `respondentNotification: respondentNotificationSchema.default({...})`:

```ts
  digestCadence: z.enum(FORM_DIGEST_CADENCES).default("inherit"),
```

- [ ] **Step 2: Verify defaults parse**

Run: `cd packages/shared && npx tsc --noEmit`
Expected: exit 0. `DEFAULT_FORM_SETTINGS` now includes `digestCadence: "inherit"` because `formSettingsSchema.parse({})` applies the default.

- [ ] **Step 3: Commit**

```bash
git add packages/shared/src/schemas/form-settings.ts
git commit -m "feat(shared): add digestCadence to form settings schema"
```

---

## Task 3: Database schema — enum + columns

**Files:**
- Modify: `apps/api/src/db/schema/_shared.ts`
- Modify: `apps/api/src/db/schema/identity.ts`
- Modify: `apps/api/src/db/schema/forms.ts`

- [ ] **Step 1: Add the pg enum**

In `apps/api/src/db/schema/_shared.ts`, add `DIGEST_CADENCES` to the existing `@qub/shared` import list, then add the enum next to the others:

```ts
export const digestCadenceEnum = pgEnum("digest_cadence", DIGEST_CADENCES);
```

- [ ] **Step 2: Add workspace columns**

In `apps/api/src/db/schema/identity.ts`, update the `_shared` import to include `digestCadenceEnum`:

```ts
import { citext, digestCadenceEnum, memberRoleEnum } from "./_shared";
```

Add two columns inside the `workspaces` table definition (after `ownerId`, before `createdAt`):

```ts
    digestCadence: digestCadenceEnum("digest_cadence").notNull().default("off"),
    digestLastSentAt: timestamp("digest_last_sent_at", { withTimezone: true }),
```

(`timestamp` is already imported in this file.)

- [ ] **Step 3: Add the forms watermark column**

In `apps/api/src/db/schema/forms.ts`, add to the `forms` table definition (place it near the other timestamp columns such as `publishedAt`/`closedAt`):

```ts
    digestLastSentAt: timestamp("digest_last_sent_at", { withTimezone: true }),
```

Confirm `timestamp` is imported in `forms.ts`; if not, add it to the `drizzle-orm/pg-core` import.

- [ ] **Step 4: Typecheck the schema**

Run: `cd apps/api && npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/db/schema/_shared.ts apps/api/src/db/schema/identity.ts apps/api/src/db/schema/forms.ts
git commit -m "feat(db): add digest cadence enum and watermark columns"
```

---

## Task 4: Generate and apply the migration

**Files:**
- Create: `apps/api/drizzle/<generated>.sql` (via tooling)

- [ ] **Step 1: Generate the migration**

Run: `cd apps/api && pnpm db:generate`
Expected: a new SQL file under `apps/api/drizzle/` creating the `digest_cadence` enum type and adding three columns (`workspaces.digest_cadence`, `workspaces.digest_last_sent_at`, `forms.digest_last_sent_at`).

- [ ] **Step 2: Inspect the generated SQL**

Open the newest file in `apps/api/drizzle/`. Confirm it contains `CREATE TYPE "public"."digest_cadence"`, `ALTER TABLE "workspaces" ADD COLUMN "digest_cadence" ... DEFAULT 'off'`, and the two `digest_last_sent_at` columns. No `DROP` of existing data.

- [ ] **Step 3: Apply it**

Run: `cd apps/api && pnpm db:migrate`
Expected: `✅ Migrations applied.`

- [ ] **Step 4: Verify columns exist**

Run (PowerShell, using the local psql):
```
$env:PGPASSWORD='Born2win!'; & 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -U postgres -h 127.0.0.1 -d qubforms_dev -c "\d workspaces"
```
Expected: `digest_cadence` and `digest_last_sent_at` listed.

- [ ] **Step 5: Commit**

```bash
git add apps/api/drizzle/
git commit -m "feat(db): migration for digest cadence enum and columns"
```

---

## Task 5: Pure scheduling engine + Vitest

**Files:**
- Create: `apps/api/vitest.config.ts`
- Modify: `apps/api/package.json`
- Create: `apps/api/src/services/digest/schedule.ts`
- Test: `apps/api/src/services/digest/schedule.test.ts`

- [ ] **Step 1: Add Vitest**

Run: `cd apps/api && pnpm add -D vitest`
Then add a `test` script to `apps/api/package.json` `scripts` (next to `db:migrate`):

```json
    "test": "vitest run",
```

- [ ] **Step 2: Add Vitest config**

Create `apps/api/vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
```

- [ ] **Step 3: Write the failing test**

Create `apps/api/src/services/digest/schedule.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { currentWindow, isDue, previousWindow } from "./schedule";

// Fixed clocks (local time). 2026-06-01 is a Monday.
const monday = new Date(2026, 5, 1, 8, 0, 0); //  Mon Jun 1 2026 08:00
const tuesday = new Date(2026, 5, 2, 8, 0, 0); // Tue Jun 2 2026 08:00
const firstOfMonth = monday; // also the 1st

describe("isDue", () => {
  it("daily is due when not already sent today", () => {
    expect(isDue("daily", tuesday, null)).toBe(true);
    const earlierToday = new Date(2026, 5, 2, 1, 0, 0);
    expect(isDue("daily", tuesday, earlierToday)).toBe(false); // already sent today
    const yesterday = new Date(2026, 5, 1, 8, 0, 0);
    expect(isDue("daily", tuesday, yesterday)).toBe(true);
  });

  it("weekly is due only on Mondays", () => {
    expect(isDue("weekly", monday, null)).toBe(true);
    expect(isDue("weekly", tuesday, null)).toBe(false);
  });

  it("monthly is due only on the 1st", () => {
    expect(isDue("monthly", firstOfMonth, null)).toBe(true);
    expect(isDue("monthly", tuesday, null)).toBe(false);
  });
});

describe("currentWindow", () => {
  it("uses lastSentAt as the start when present", () => {
    const last = new Date(2026, 4, 25, 8, 0, 0);
    const w = currentWindow("weekly", monday, last);
    expect(w.start).toEqual(last);
    expect(w.end).toEqual(monday);
  });

  it("falls back to one interval before now on first send", () => {
    const w = currentWindow("weekly", monday, null);
    expect(w.end).toEqual(monday);
    expect(monday.getTime() - w.start.getTime()).toBe(7 * 24 * 60 * 60 * 1000);
  });
});

describe("previousWindow", () => {
  it("is the interval immediately preceding the current window", () => {
    const w = previousWindow("weekly", monday, null);
    const cur = currentWindow("weekly", monday, null);
    expect(w.end).toEqual(cur.start);
    expect(cur.start.getTime() - w.start.getTime()).toBe(7 * 24 * 60 * 60 * 1000);
  });
});
```

- [ ] **Step 4: Run the test to verify it fails**

Run: `cd apps/api && pnpm test`
Expected: FAIL — `Cannot find module './schedule'` (file not created yet).

- [ ] **Step 5: Implement the engine**

Create `apps/api/src/services/digest/schedule.ts`:

```ts
import type { DigestCadence } from "@qub/shared";

/** Cadences that actually send (everything except "off"/"inherit"). */
export type ActiveCadence = Exclude<DigestCadence, "off">; // "daily" | "weekly" | "monthly"

export interface DigestWindow {
  start: Date;
  end: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Whether a scope on `cadence` should send on this tick. Calendar-anchored
 * (weekly→Monday, monthly→1st) plus an idempotency guard: never twice in one
 * calendar day. `getDay()` is 0=Sunday..1=Monday; `getDate()` is the day of month.
 */
export function isDue(cadence: ActiveCadence, now: Date, lastSentAt: Date | null): boolean {
  if (lastSentAt && lastSentAt >= startOfDay(now)) return false;
  switch (cadence) {
    case "daily":
      return true;
    case "weekly":
      return now.getDay() === 1;
    case "monthly":
      return now.getDate() === 1;
  }
}

function intervalBefore(cadence: ActiveCadence, ref: Date): Date {
  switch (cadence) {
    case "daily":
      return new Date(ref.getTime() - DAY_MS);
    case "weekly":
      return new Date(ref.getTime() - 7 * DAY_MS);
    case "monthly": {
      const d = new Date(ref);
      d.setMonth(d.getMonth() - 1);
      return d;
    }
  }
}

/** Reporting window for the email body: (start, now]. */
export function currentWindow(
  cadence: ActiveCadence,
  now: Date,
  lastSentAt: Date | null,
): DigestWindow {
  return { start: lastSentAt ?? intervalBefore(cadence, now), end: now };
}

/** The window immediately preceding `currentWindow`, for the trend comparison. */
export function previousWindow(
  cadence: ActiveCadence,
  now: Date,
  lastSentAt: Date | null,
): DigestWindow {
  const cur = currentWindow(cadence, now, lastSentAt);
  const span = cur.end.getTime() - cur.start.getTime();
  return { start: new Date(cur.start.getTime() - span), end: cur.start };
}
```

- [ ] **Step 6: Run the test to verify it passes**

Run: `cd apps/api && pnpm test`
Expected: PASS (all three describe blocks green).

- [ ] **Step 7: Commit**

```bash
git add apps/api/vitest.config.ts apps/api/package.json apps/api/src/services/digest/schedule.ts apps/api/src/services/digest/schedule.test.ts
git commit -m "feat(digest): pure scheduling engine with vitest coverage"
```

---

## Task 6: Digest email composition

**Files:**
- Create: `apps/api/src/services/email/digest-email.ts`
- Modify: `apps/api/src/services/email/index.ts`

The existing `layout()` and `send()` live in `email/index.ts` but are module-private. Export them so the digest module can reuse the branded wrapper.

- [ ] **Step 1: Export the shared helpers from `index.ts`**

In `apps/api/src/services/email/index.ts`, change the two declarations to named exports:

```ts
export function layout(title: string, bodyHtml: string, cta?: { label: string; url: string }) {
```
```ts
export async function send(msg: EmailMessage) {
```

Also export `escapeHtml`:

```ts
export function escapeHtml(s: string): string {
```

- [ ] **Step 2: Define the digest payload + composer**

Create `apps/api/src/services/email/digest-email.ts`:

```ts
import type { ActiveCadence } from "../digest/schedule";
import { env } from "../../env";
import { escapeHtml, layout, send } from "./index";

export interface DigestFormStat {
  formId: string;
  title: string;
  /** Completed responses in the current window. */
  responses: number;
  /** completed ÷ started in the window, 0..1; null when nothing started. */
  completionRate: number | null;
  /** % change in responses vs the previous window; null on first send. */
  trendPct: number | null;
}

export interface DigestPayload {
  to: string;
  cadence: ActiveCadence;
  /** Workspace name (roll-up) or form title (single-form digest). */
  scopeLabel: string;
  /** Single form → /results link target; used for the empty-state nudge. */
  shareUrl: string;
  stats: DigestFormStat[];
}

const CADENCE_WORD: Record<ActiveCadence, string> = {
  daily: "daily",
  weekly: "weekly",
  monthly: "monthly",
};

function rateText(rate: number | null): string {
  return rate == null ? "—" : `${Math.round(rate * 100)}%`;
}

function trendText(pct: number | null): string {
  if (pct == null) return "";
  const arrow = pct >= 0 ? "▲" : "▼";
  return ` ${arrow} ${Math.abs(Math.round(pct))}%`;
}

/**
 * Compose + send a digest. Sends even when every form is zero (empty digests
 * carry a share nudge — spec decision). Throws on transport failure so the
 * caller can decide whether to advance the watermark.
 */
export async function sendDigestEmail(payload: DigestPayload): Promise<void> {
  const word = CADENCE_WORD[payload.cadence];
  const total = payload.stats.reduce((n, s) => n + s.responses, 0);
  const subject = `Your ${word} Qub-Forms digest — ${payload.scopeLabel}`;

  if (total === 0) {
    const body = `<p>No new responses this ${word} for <strong>${escapeHtml(payload.scopeLabel)}</strong>.</p>
      <p>Share your form to start collecting answers.</p>`;
    await send({
      to: payload.to,
      subject,
      text: `No new responses this ${word} for ${payload.scopeLabel}. Share your form: ${payload.shareUrl}`,
      html: layout(`Your ${word} digest`, body, { label: "Share your form", url: payload.shareUrl }),
    });
    return;
  }

  const rows = payload.stats
    .map((s) => {
      const url = `${env.WEB_ORIGIN}/form/${s.formId}/results?view=responses`;
      return `<tr>
        <td style="padding:6px 12px 6px 0"><a href="${url}" style="color:#0b0b0c;font-weight:600;text-decoration:none">${escapeHtml(s.title)}</a></td>
        <td style="padding:6px 12px 6px 0;text-align:right">${s.responses}${trendText(s.trendPct)}</td>
        <td style="padding:6px 0;text-align:right;color:#78716c">${rateText(s.completionRate)}</td>
      </tr>`;
    })
    .join("");
  const header = `<tr><td style="padding:0 12px 8px 0;color:#a8a29e;font-size:12px">Form</td>
    <td style="padding:0 12px 8px 0;text-align:right;color:#a8a29e;font-size:12px">Responses</td>
    <td style="padding:0 0 8px 0;text-align:right;color:#a8a29e;font-size:12px">Completion</td></tr>`;
  const text = payload.stats
    .map((s) => `${s.title}: ${s.responses} responses, ${rateText(s.completionRate)} completion`)
    .join("\n");

  await send({
    to: payload.to,
    subject,
    text: `${payload.scopeLabel} — this ${word}:\n\n${text}`,
    html: layout(
      `Your ${word} digest`,
      `<p style="color:#57534e;font-size:14px">${escapeHtml(payload.scopeLabel)} — this ${word}.</p>
       <table style="border-collapse:collapse;font-size:14px;width:100%">${header}${rows}</table>`,
    ),
  });
}
```

- [ ] **Step 3: Typecheck**

Run: `cd apps/api && npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/services/email/index.ts apps/api/src/services/email/digest-email.ts
git commit -m "feat(digest): branded digest email composer"
```

---

## Task 7: Digest orchestration service

**Files:**
- Create: `apps/api/src/services/digest/digest.service.ts`

- [ ] **Step 1: Implement the service**

Create `apps/api/src/services/digest/digest.service.ts`:

```ts
import { and, eq, gt, lte, ne, or, sql } from "drizzle-orm";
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
    .where(sql`${forms.settings}->>'digestCadence' IN ('daily','weekly','monthly')`);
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
```

- [ ] **Step 2: Typecheck**

Run: `cd apps/api && npx tsc --noEmit`
Expected: exit 0. If anything fails, verify column names against the schema (`responses.submittedAt`, `responses.startedAt`, `responses.status`, `forms.workspaceId`, `forms.settings`, `forms.title`) — all exist per the current schema files.

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/services/digest/digest.service.ts
git commit -m "feat(digest): orchestration service with per-scope isolation"
```

---

## Task 8: Wire the cron job

**Files:**
- Modify: `apps/api/src/services/scheduler.ts`

- [ ] **Step 1: Import and schedule**

In `apps/api/src/services/scheduler.ts`, add the import near the others:

```ts
import { runDigests } from "./digest/digest.service";
```

Inside `startScheduler()`, before the final `logger.info(...)`, add:

```ts
  // Scheduled activity digests — daily at 08:00 server time; the job decides
  // which workspaces/forms are due (spec §digest).
  cron.schedule("0 8 * * *", () => {
    void runDigests().catch((err) => logger.error({ err }, "digest job failed"));
  });
```

Update the boot log line to:

```ts
  logger.info("⏰ Scheduler started (webhook retries, form closes, cleanup, digests)");
```

- [ ] **Step 2: Typecheck**

Run: `cd apps/api && npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/services/scheduler.ts
git commit -m "feat(digest): schedule daily digest cron job"
```

---

## Task 9: Workspace digest cadence API

**Files:**
- Modify: `packages/shared/src/schemas/workspace.ts`
- Modify: `packages/shared/src/dto.ts`
- Modify: `apps/api/src/services/workspace.service.ts`
- Modify: `apps/api/src/controllers/workspace.controller.ts`

- [ ] **Step 1: Extend the update schema**

In `packages/shared/src/schemas/workspace.ts`, add the import and make `name` optional alongside an optional `digestCadence`:

```ts
import { z } from "zod";
import { DIGEST_CADENCES } from "../constants";
import { emailSchema } from "./auth";

export const updateWorkspaceSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    digestCadence: z.enum(DIGEST_CADENCES).optional(),
  })
  .refine((v) => v.name !== undefined || v.digestCadence !== undefined, {
    message: "Nothing to update.",
  });
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
```

- [ ] **Step 2: Add `digestCadence` to the DTO**

In `packages/shared/src/dto.ts`, find the `WorkspaceDetailDto` interface and add:

```ts
  digestCadence: DigestCadence;
```

Add `DigestCadence` to the `@qub/shared` constants import at the top of `dto.ts` (it imports types from `./constants` / siblings — add `DigestCadence` there).

- [ ] **Step 3: Update the service**

In `apps/api/src/services/workspace.service.ts`:

Replace `renameWorkspace` with a generalized `updateWorkspace` (keep the name for the controller, or rename the controller call in Step 4). Implementation:

```ts
export async function updateWorkspace(
  userId: string,
  workspaceId: string,
  input: UpdateWorkspaceInput,
): Promise<WorkspaceDetailDto> {
  await requireWorkspaceRole(userId, workspaceId, "owner");
  const patch: Partial<typeof workspaces.$inferInsert> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.digestCadence !== undefined) patch.digestCadence = input.digestCadence;
  await db.update(workspaces).set(patch).where(eq(workspaces.id, workspaceId));
  return getWorkspaceDetail(userId, workspaceId);
}
```

Add `UpdateWorkspaceInput` to the `@qub/shared` import list. Then, in `getWorkspaceDetail`, add `digestCadence: workspace.digestCadence` to the returned object.

- [ ] **Step 4: Update the controller**

In `apps/api/src/controllers/workspace.controller.ts`, find the handler that calls `renameWorkspace` (likely `rename`). Change it to call `updateWorkspace` with the full validated body instead of just `name`. For example:

```ts
export async function rename(req: Request, res: Response) {
  const detail = await updateWorkspace(req.auth!.userId, req.params.workspaceId!, req.body);
  res.json(detail);
}
```

Adjust the import from `../services/workspace.service` to `updateWorkspace`. (The route in `workspaces.routes.ts` already validates with `updateWorkspaceSchema` and gates on `requireRole("owner")` — no route change needed.)

- [ ] **Step 5: Typecheck both packages**

Run: `cd packages/shared && npx tsc --noEmit && cd ../../apps/api && npx tsc --noEmit`
Expected: exit 0 for both.

- [ ] **Step 6: Commit**

```bash
git add packages/shared/src/schemas/workspace.ts packages/shared/src/dto.ts apps/api/src/services/workspace.service.ts apps/api/src/controllers/workspace.controller.ts
git commit -m "feat(digest): workspace cadence update API"
```

---

## Task 10: Workspace settings UI — cadence select

**Files:**
- Modify: `apps/web/src/features/settings/api.ts`
- Modify: `apps/web/src/features/settings/hooks.ts`
- Modify: `apps/web/src/routes/_app.settings.workspace.tsx`

- [ ] **Step 1: Inspect the existing rename API + hook**

Open `apps/web/src/features/settings/api.ts` and `hooks.ts`. The rename call PATCHes `/workspaces/:id` with `{ name }` and there is a `useRenameWorkspace(workspaceId)` mutation that invalidates the workspace-detail query. Reuse the same endpoint.

- [ ] **Step 2: Add a digest update API + hook**

In `apps/web/src/features/settings/api.ts`, add a method next to the rename one (match the existing `api.patch` signature used there):

```ts
  updateWorkspaceDigest: (workspaceId: string, digestCadence: DigestCadence) =>
    api.patch<WorkspaceDetailDto>(`/workspaces/${workspaceId}`, { digestCadence }),
```

Import `DigestCadence` and `WorkspaceDetailDto` from `@qub/shared` at the top if not already present.

In `apps/web/src/features/settings/hooks.ts`, add a mutation mirroring `useRenameWorkspace` (same query invalidation):

```ts
export function useUpdateWorkspaceDigest(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (digestCadence: DigestCadence) =>
      settingsApi.updateWorkspaceDigest(workspaceId, digestCadence),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.workspaceDetail(workspaceId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}
```

Match the exact `settingsApi`/`qk`/`toast` names already imported in `hooks.ts` (adjust if the file uses a different api object name).

- [ ] **Step 3: Render the select (owner only)**

In `apps/web/src/routes/_app.settings.workspace.tsx`, import the hook and `DigestCadence`:

```ts
import { ROLE_RANK, type DigestCadence, type MemberRole, type WorkspaceDetailDto } from "@qub/shared";
import { useUpdateWorkspaceDigest, /* ...existing... */ } from "@/features/settings/hooks";
```

Inside `WorkspacePanels`, add the hook with the others:

```ts
  const updateDigest = useUpdateWorkspaceDigest(detail.id);
```

Add a new section after the "General" `SettingsSection`:

```tsx
      <SettingsSection title="Email digests" description="A periodic summary of responses, sent to the workspace owner.">
        <label className="flex items-center gap-3">
          <span className="text-sm font-medium text-ink">Send me a digest</span>
          <select
            value={detail.digestCadence}
            disabled={!isOwner}
            onChange={(e) => updateDigest.mutate(e.target.value as DigestCadence)}
            className="h-9 rounded-lg border border-line bg-surface px-2 text-sm"
          >
            <option value="off">Off</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </label>
      </SettingsSection>
```

- [ ] **Step 4: Typecheck**

Run: `cd apps/web && npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/features/settings/api.ts apps/web/src/features/settings/hooks.ts apps/web/src/routes/_app.settings.workspace.tsx
git commit -m "feat(digest): workspace digest cadence setting UI"
```

---

## Task 11: Per-form digest select in form settings dialog

**Files:**
- Modify: `apps/web/src/features/builder/FormSettingsDialog.tsx`

- [ ] **Step 1: Add the select inside a new section**

In `apps/web/src/features/builder/FormSettingsDialog.tsx`, add a new `<Section>` after the "On completion" section (before the closing `</div>` of the `space-y-5` wrapper). It writes through the existing `set()` helper, which already persists `form.settings` via `onSave`:

```tsx
        <Section title="Email digest">
          <SettingRow label="This form's digest" hint="Inherit the workspace digest, send its own, or exclude it.">
            <select
              value={s.digestCadence}
              onChange={(e) => set({ digestCadence: e.target.value as FormSettings["digestCadence"] })}
              className="h-9 rounded-lg border border-line bg-surface px-2 text-sm"
            >
              <option value="inherit">Inherit workspace</option>
              <option value="off">Exclude</option>
              <option value="daily">Daily (own)</option>
              <option value="weekly">Weekly (own)</option>
              <option value="monthly">Monthly (own)</option>
            </select>
          </SettingRow>
        </Section>
```

`s` is `form.settings` and now includes `digestCadence` (Task 2). `SettingRow` and `Section` are already defined/imported in this file.

- [ ] **Step 2: Typecheck**

Run: `cd apps/web && npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/features/builder/FormSettingsDialog.tsx
git commit -m "feat(digest): per-form digest cadence in settings dialog"
```

---

## Task 12: Manual end-to-end verification

**Files:**
- Create: `apps/api/src/scripts/run-digests.ts`

- [ ] **Step 1: Add the verification harness**

Create `apps/api/src/scripts/run-digests.ts`:

```ts
import { pool } from "../db/client";
import { runDigests } from "../services/digest/digest.service";
import { logger } from "../lib/logger";

/** Manual digest run. Usage: tsx src/scripts/run-digests.ts [ISO-datetime] */
async function main() {
  const arg = process.argv[2];
  const now = arg ? new Date(arg) : new Date();
  const result = await runDigests(now);
  logger.info(result, `digest run for ${now.toISOString()}`);
  await pool.end();
}

main().catch(async (err) => {
  logger.error({ err }, "manual digest run failed");
  await pool.end();
  process.exit(1);
});
```

- [ ] **Step 2: Seed fresh data**

Run: `cd apps/api && pnpm db:seed`
Expected: demo account + sample form + 8 templates seeded (or "already exists" if present).

- [ ] **Step 3: Enable a digest for the demo workspace**

Run (PowerShell):
```
$env:PGPASSWORD='Born2win!'; & 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -U postgres -h 127.0.0.1 -d qubforms_dev -c "UPDATE workspaces SET digest_cadence='weekly', digest_last_sent_at=NULL WHERE name='Demo Workspace';"
```
Expected: `UPDATE 1`.

- [ ] **Step 4: Run the digest on a Monday clock with the console transport**

Mail transport defaults to `console` (see `apps/api/.env`). Pick a Monday so the weekly cadence is due — e.g. 2026-06-01:

Run: `cd apps/api && npx tsx src/scripts/run-digests.ts 2026-06-01T08:00:00`
Expected: log line `digest run ... { sent: 1, skipped: 0, failed: 0 }`, and a `[email:console]` block whose subject is `Your weekly Qub-Forms digest — Demo Workspace`. Body lists the sample form ("Customer feedback") with a response count and completion column. (With no responses yet, expect the empty-state nudge instead — that is correct per the "send even when empty" decision.)

- [ ] **Step 5: Verify the watermark advanced + idempotency**

Run the same command again:

Run: `cd apps/api && npx tsx src/scripts/run-digests.ts 2026-06-01T08:00:00`
Expected: `{ sent: 0, skipped: 1, failed: 0 }` — the watermark (set to the run time) now blocks a second same-day send.

- [ ] **Step 6: Verify per-form override routing**

Set the sample form to its own daily cadence and confirm it sends as a single-form digest and drops out of the roll-up:
```
$env:PGPASSWORD='Born2win!'; & 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -U postgres -h 127.0.0.1 -d qubforms_dev -c "UPDATE forms SET settings = jsonb_set(settings,'{digestCadence}','\"daily\"'), digest_last_sent_at=NULL WHERE title='Customer feedback'; UPDATE workspaces SET digest_last_sent_at=NULL WHERE name='Demo Workspace';"
```
Run: `cd apps/api && npx tsx src/scripts/run-digests.ts 2026-06-02T08:00:00`
Expected: two sends — one workspace roll-up (now excluding "Customer feedback") and one single-form digest titled `… — Customer feedback`.

- [ ] **Step 7: Run the unit suite once more**

Run: `cd apps/api && pnpm test`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/scripts/run-digests.ts
git commit -m "chore(digest): manual verification harness"
```

---

## Self-Review Notes (for the implementer)

- **Spec coverage:** workspace roll-up (Task 7), per-form override incl. opt-out/own-cadence (Tasks 2, 7), cadence enum `off|daily|weekly|monthly` + form `inherit` (Tasks 1–3), single daily cron (Task 8), owner-only recipient (Task 7 `ownerEmail`), counts + completion + trend (Task 6 composer, Task 7 `buildStat`), off-by-default (Task 3 column default `'off'`, Task 2 form default `'inherit'`), send-when-empty nudge (Task 6), calendar-anchored + watermark (Task 5), JSONB absent-key handling (Task 7 `or(... IS NULL)`), Vitest engine tests (Task 5), manual flow verification (Task 12).
- **Trend on first send** is `null` (no prior data) and the composer omits the arrow — matches the spec.
- **Watermark advances only on success:** the `db.update(... digestLastSentAt: now)` calls live *after* the `await sendDigestEmail(...)` inside each per-scope function, and those functions run inside the per-scope `try/catch` in `runDigests`. A throw skips the update.
- **Time zone:** all date math is server-local (`getDay`, `getDate`, `Date` constructors) per the documented v1 assumption.
