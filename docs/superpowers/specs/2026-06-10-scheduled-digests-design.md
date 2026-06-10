# Scheduled Email Digests — Design

**Date:** 2026-06-10
**Status:** Approved (pre-implementation)
**Feature:** Periodic summary emails of form activity, delivered to workspace owners.

## Summary

Add recurring "digest" emails that summarize form-response activity. Two scopes:

- **Workspace roll-up** — one email to the workspace owner summarizing all forms that
  use the default (`inherit`) digest setting.
- **Per-form digest** — a form can opt out of the roll-up and instead get its own
  email on its own cadence.

Built on the existing `node-cron` scheduler, the transport-agnostic email service, and
the `responses_form_status_submitted_idx` index. Recipient is the workspace **owner
only** in v1.

## Decisions (settled during brainstorming)

| Question | Decision |
| --- | --- |
| Granularity | Workspace roll-up **and** per-form override (both) |
| Per-form override controls | Opt-out **and** frequency, via a unified cadence value |
| Cadence set | `off | daily | weekly | monthly` (form level also has `inherit`) |
| Cron model | Single daily cron; per-scope calendar "due" check |
| Recipient | Workspace **owner only** (per-member deferred) |
| Content | New-response count **+ completion rate + trend** vs prior period |
| Default | **Off** (opt-in) for all workspaces and forms |
| Empty period | **Send anyway**, with a "share your form" nudge |
| Window/state strategy | Calendar-anchored due-check **+ `last_sent_at` watermark** (Approach 2) |
| Time zone | Server-local for v1 (per-workspace TZ deferred) |
| Testing | Vitest for the pure scheduling engine; manual verification of the DB/email flow |

## Out of scope (v1 / YAGNI)

- Per-member recipient preferences (owner-only for now).
- Per-workspace time zones ("Monday"/"the 1st" are server-local).
- Preview/"send test digest now" button; per-form custom subject lines.
- Automated tests of the DB/email orchestration layer (manual verification only).

## Data model

### Shared constants — `packages/shared/src/constants.ts`

```ts
export const DIGEST_CADENCES = ["off", "daily", "weekly", "monthly"] as const;
export const FORM_DIGEST_CADENCES = ["inherit", ...DIGEST_CADENCES] as const;
export type DigestCadence = (typeof DIGEST_CADENCES)[number];
export type FormDigestCadence = (typeof FORM_DIGEST_CADENCES)[number];
```

### Workspace level — new columns on `workspaces`

`workspaces` currently has no settings blob, so dedicated columns are the natural home.

- `digest_cadence` — new pg enum `digest_cadence` (`DIGEST_CADENCES`), `NOT NULL DEFAULT 'off'`.
- `digest_last_sent_at` — `timestamptz NULL` (watermark; system-managed).

### Form level

Per-form **config** follows the existing convention that form options live in the
`form.settings` JSONB:

- `form.settings.digestCadence: FormDigestCadence` — added to the Zod settings schema
  with `.default("inherit")`. Because `settings` is parsed through Zod on read, existing
  forms need **no data backfill** — they read back as `"inherit"`.

Per-form **runtime state** is a column (state, not user config):

- `forms.digest_last_sent_at` — `timestamptz NULL`.

### Migration

`pnpm db:generate` emits the new enum + three columns; defaults cover existing rows, so
no backfill script is required.

### Semantics

- Workspace `digest_cadence`:
  - `off` (default) → no workspace digest.
  - `daily | weekly | monthly` → owner receives a roll-up of all `inherit` forms.
- Form `settings.digestCadence`:
  - `inherit` (default) → folded into the workspace roll-up.
  - `off` → excluded from all digests.
  - `daily | weekly | monthly` → drops out of the roll-up; gets its own email at that cadence.

## Scheduling engine (pure) — `apps/api/src/services/digest/schedule.ts`

Pure functions, no I/O, exhaustively unit-testable with fixed clocks.

```ts
isDue(cadence, now, lastSentAt): boolean
//  daily   → not already sent today (lastSentAt < startOfToday(now))
//  weekly  → now is Monday        AND not already sent today
//  monthly → now is the 1st       AND not already sent today
//  off | inherit → false (callers filter these out before calling)

currentWindow(cadence, now, lastSentAt): { start: Date; end: Date }
//  end = now; start = lastSentAt ?? (now − interval)
//  interval: daily = 1d, weekly = 7d, monthly = 1 calendar month

previousWindow(cadence, now, lastSentAt): { start: Date; end: Date }
//  the interval immediately preceding currentWindow.start (for the trend %)
```

**Properties:**

- **Calendar-anchored + watermark guard.** Send-days are predictable (Mondays / the 1st),
  while the `lastSentAt < startOfToday` guard makes the daily tick idempotent and lets a
  late/missed run still send exactly once. A missed run is absorbed because
  `currentWindow.start` stretches back to the last actual send.
- **Server-local time.** "Monday" and "the 1st" are evaluated in server local time
  (the cron runs at a fixed server hour). Documented assumption; per-workspace TZ is a
  separate future feature.

## Service & orchestration — `apps/api/src/services/digest/digest.service.ts`

Single entry point invoked by the cron:

```ts
runDigests(now = new Date()): Promise<{ sent: number; skipped: number; failed: number }>
```

**Flow:**

1. **Workspace scopes** — `SELECT … FROM workspaces WHERE digest_cadence <> 'off'`; keep
   those where `isDue(cadence, now, digest_last_sent_at)`.
2. **Per-form scopes** — forms whose `settings->>'digestCadence'` is `daily|weekly|monthly`;
   keep those where `isDue(...)`.
3. **Build + send each scope** in isolation (see error handling).

**JSONB absent-key handling (correctness detail).** Existing forms have no `digestCadence`
key in their `settings` blob, so `settings->>'digestCadence'` returns `NULL` for them. The
queries must treat `NULL` as the default `inherit`:

- Roll-up form selection: `settings->>'digestCadence' = 'inherit' OR settings->>'digestCadence' IS NULL`.
- Per-form scope selection: `settings->>'digestCadence' IN ('daily','weekly','monthly')`
  (NULL correctly excluded → absent key stays in the roll-up).

**Workspace digest build:**

- Resolve owner email (join `users` on `workspaces.owner_id`).
- Select that workspace's forms with `settings.digestCadence = 'inherit'`.
- Per form, three index-covered counts:
  - completed responses in `currentWindow` (`status = 'completed'`, `submitted_at` in window),
  - started responses in `currentWindow` (for completion rate = completed ÷ started, divide-by-zero guarded). **Definition:** "started" counts responses whose `started_at` falls in the window; "completed" counts responses whose `submitted_at` falls in the window. A response that starts in one window and completes in the next is a known minor cross-window skew, acceptable for a digest summary (not a precise funnel),
  - completed responses in `previousWindow` (for trend %; omitted when the prior window has no data, e.g. first send).
- Compose the email; **send even when all forms are zero** (empty digest carries the share nudge).
- On successful send, set `digest_last_sent_at = now`.

**Per-form digest build:** identical metrics for the one form → owner; advance
`forms.digest_last_sent_at`.

**Error handling (mirrors the webhook/notify "log, never throw" convention):**

- Each scope's build+send is wrapped in its own `try/catch`; a failure increments `failed`
  and continues — a flaky SMTP host cannot abort other scopes' digests.
- **Watermark advances only on a confirmed successful send.** A failed send leaves
  `last_sent_at` untouched, so the next daily tick retries it and the window naturally
  covers the gap. This makes the cron an at-least-once delivery loop with the window as
  the dedup key — no silent data loss, no double-sends.

## Presentation layer

### Email — `apps/api/src/services/email/index.ts`

New `sendDigestEmail()` reusing the existing `layout()` + `send()` and the same HTML-table
style as `sendSelfNotificationEmail`:

- **Workspace roll-up:** subject *"Your weekly Qub-Forms digest"* (cadence word varies).
  Body = a table, one row per `inherit` form: **title · new responses · completion rate ·
  trend** (↑/↓ % vs prior period, omitted on first send), each row linking to that form's
  results. All-zero periods render the **share nudge** instead of an empty table.
- **Per-form digest:** subject *"Weekly digest: {form title}"* — the same three stats for
  the one form + a results link.
- Plain-text fallback for both; transport (console/file/smtp) is unchanged.

### Settings UI — native controls only (no component libraries)

- **Workspace digest** — a native `<select>` (`off | daily | weekly | monthly`) in
  `apps/web/src/routes/_app.settings.workspace.tsx`, owner-only (role-gated). Persists via
  a new `digestCadence` field on the existing `PATCH /api/workspaces/:id` update.
- **Per-form digest** — a native `<select>` (`inherit | off | daily | weekly | monthly`)
  in the form settings dialog, alongside the existing `notifySelfEmails` / branding
  controls. Persists into `form.settings.digestCadence` through the **existing settings-save
  path** — no new form endpoint.

## Scheduler wiring — `apps/api/src/services/scheduler.ts`

Add one job to `startScheduler()`:

```ts
// Scheduled activity digests — daily at 08:00 server time; the job decides what's due.
cron.schedule("0 8 * * *", () => {
  void runDigests().catch((err) => logger.error({ err }, "digest job failed"));
});
```

Update the boot log line to mention digests.

## Testing & verification

- **Vitest (new) for the pure engine.** Add Vitest + a `test` script; unit-test
  `schedule.ts` with fixed clocks:
  - daily/weekly/monthly `isDue` (Monday/1st detection),
  - already-sent-today idempotency guard,
  - missed-run window stretch,
  - first-send (null watermark) one-interval lookback,
  - `currentWindow` / `previousWindow` boundaries.
- **Manual verification of the DB/email flow.** Run `runDigests(fixedNow)` against the
  seeded DB with the `console` mail transport; eyeball counts, completion rate, trend,
  the empty-digest nudge, per-form-vs-roll-up routing, and watermark advancement.

## Files touched (anticipated)

**New:**
- `apps/api/src/services/digest/schedule.ts` (pure engine)
- `apps/api/src/services/digest/schedule.test.ts` (Vitest)
- `apps/api/src/services/digest/digest.service.ts` (orchestration)

**Modified:**
- `packages/shared/src/constants.ts` (cadence enums)
- `packages/shared` form-settings Zod schema (`digestCadence`)
- `apps/api/src/db/schema/_shared.ts` (`digest_cadence` pg enum)
- `apps/api/src/db/schema/identity.ts` (`workspaces` columns)
- `apps/api/src/db/schema/forms.ts` (`forms.digest_last_sent_at`)
- `apps/api/src/services/email/index.ts` (`sendDigestEmail`)
- `apps/api/src/services/scheduler.ts` (cron job)
- workspace update service + route (workspace `digestCadence`)
- `apps/web/src/routes/_app.settings.workspace.tsx` (workspace select)
- form settings dialog component (per-form select)
- `apps/api/package.json` (Vitest + `test` script)
- new Drizzle migration (generated)
