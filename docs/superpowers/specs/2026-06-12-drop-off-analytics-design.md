# Per-Question Drop-Off Analytics — Design

**Date:** 2026-06-12
**Status:** Approved (design); pending implementation plan
**Area:** `apps/api` (results + public ingest), `apps/web` (renderer + Insights), `packages/shared` (DTO)

## Problem

The Insights view already renders a "Question drop-off" section, but it is structurally
incapable of measuring drop-off. Its funnel query
([`results.service.ts`](../../../apps/api/src/services/results.service.ts)) counts only
`status = 'completed'` responses. A completed response, by definition, answered every
question in its path — so the bars are all ≈ submissions, and the one population that
defines abandonment (the `partial` responses) is filtered out entirely.

A second, subtler problem: a question with no answer is ambiguous. It can mean "the
respondent quit here" **or** "the logic engine branched them past it." A naive
position-ordered funnel counts both as drop-off.

## Key insight

The renderer runs the logic engine client-side and already computes each respondent's
**actual traversed path** (`flow.path` in
[`FormFlow.tsx`](../../../apps/web/src/renderer/FormFlow.tsx)). If we record which
questions a respondent *actually reached* along their real path, logic-skipped questions
are never marked reached, so they cannot masquerade as drop-off. Capturing reach
path-aware (not by canonical position) dissolves the ambiguity above.

## Decisions made during brainstorming

1. **Precision:** per-question view beacons (the precise option), not answer-derived inference.
2. **Storage:** a dedicated `response_field_views` events table (not a jsonb array on the
   response, not an extension of the anonymous `form_view_events` table).

## Architecture

### 1. Schema — `response_field_views`

A new table tracks, per response, which questions were reached:

```
response_field_views
  id          uuid pk
  response_id uuid not null fk → responses(id) on delete cascade
  field_ref   text not null
  occurred_at timestamptz not null default now()
  unique(response_id, field_ref)   -- back-nav re-reach is idempotent
  index(response_id)
```

- Tied to a response so reach correlates with the `answers` table.
- Deduped per `(response, field)` — re-reaching via back-navigation is a no-op.
- Cascades on response delete (including the partial-cleanup cron).
- `occurred_at` is stored but unused in v1; reserved for future time-on-question analytics
  so that feature needs no migration.

### 2. Signal capture (renderer)

- A new `useFieldViewTracker` hook, a sibling of
  [`useResponsePipeline`](../../../apps/web/src/features/public/useResponsePipeline.ts).
  Live mode only — preview/draft emit nothing, mirroring the existing handler pattern.
- The renderer reports the current `flow.path[pos]` ref each time `pos` advances to a new
  question. The hook accumulates reached refs in a `Set`.
- **Flush via `navigator.sendBeacon`** to the ingest endpoint: opportunistically as the
  buffer grows, and unconditionally on `visibilitychange`/`pagehide`. `sendBeacon` survives
  page unload, which is essential — abandonment *is* the unload, and a normal `fetch` would
  be cancelled, losing the most important data point (where they quit).
- Reach requires a `responseId`. Refs reached before the partial response exists (the first
  question, pre-interaction) are held in the buffer and flushed once `ensureResponse()`
  resolves. Pure bouncers who never interact create no response and no reach rows — they are
  already captured by the form-level `view` → `start` gap.

### 3. Ingestion (API)

- New public, rate-limited endpoint: `POST /public/responses/:id/field-views`
  with body `{ fieldRefs: string[] }` (zod-validated). Accepts a batch because `sendBeacon`
  posts a single blob.
- Service inserts rows with `onConflictDoNothing` on the unique constraint. Silently ignores
  unknown responses / draft forms, matching the existing `recordEvent` behaviour.
- Reuses the existing public ingest rate limiter.

### 4. Aggregation & DTO

`FunnelStep` (in `packages/shared/src/results/types.ts`) gains the fields that make it a
real funnel. All counts are computed over **partial + completed** responses:

```ts
interface FunnelStep {
  fieldRef: string;
  title: string;
  type: FieldType;
  reached: number;     // responses that actually viewed this question (path-aware)
  answered: number;    // responses with an answer for it
  dropOff: number;     // reached − answered: abandoned AT this question
  dropOffRate: number; // dropOff / reached, as 0–100
}
```

- `reached` comes from `response_field_views`; `answered` from `answers`. Both join through
  `responses` filtered to the form, **without** the `status = 'completed'` filter.
- Logic-skipped questions never appear as drop-off: they are in no one's reached set.
- This replaces the completed-only funnel query in
  [`results.service.ts`](../../../apps/api/src/services/results.service.ts) with two joins
  (reached counts, answered counts) keyed by `field_ref`, mapped over `orderedFields`.

### 5. UI (`InsightsView.tsx`)

Rework the existing "Question drop-off" section into a two-layer bar per question:

- A faint full-width track = `reached`; a filled bar = `answered`; the visible gap is
  drop-off.
- Right-side label shows `dropOffRate%`, with the single **biggest-drop** question
  highlighted (amber accent) so the problem question is immediately obvious.
- Keeps the current native-HTML / Tailwind bar style — no new chart dependency, consistent
  with the no-component-library convention.

## Edge cases

- **Back-navigation:** re-reaching a question is idempotent (unique constraint).
- **Resume from `localStorage`:** reach rows are already persisted; new reaches append.
- **Preview / draft:** no beacons, no rows.
- **No responses yet:** existing empty-state.
- **Field deleted after responses exist:** orphan `field_ref` rows are not matched against
  current `orderedFields` and drop out of the funnel naturally.

## Testing

- **Shared/aggregation:** unit test that classification is correct — a response that branched
  past Q3 must NOT count as Q3 drop-off; a response that reached-but-did-not-answer Q3 MUST.
- **API:** integration test on the funnel/insights endpoint with seeded partial + completed
  responses and field-view rows.
- **Renderer:** test that `sendBeacon` fires on `pagehide` with the buffered refs and that
  preview mode emits nothing.

## Out of scope (YAGNI for v1)

- Device / segment breakdown of the funnel.
- Date-range filtering (the rest of Insights is all-time today).
- Time-on-question (the `occurred_at` column leaves the door open without a migration).
- Real-time funnel updates over the socket.
