# Per-Question Drop-Off Analytics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Insights "Question drop-off" section into a real funnel that measures where respondents abandon, by recording each question a respondent actually reaches (path-aware) and comparing it to what they answered.

**Architecture:** A new `response_field_views` table records, per response, which questions were reached. The renderer reports reach via `navigator.sendBeacon` (survives page unload) batched through the existing public-response pipeline. A pure `buildFunnel` aggregator in `packages/shared` computes `reached`/`answered`/`dropOff` per question over partial + completed responses; logic-skipped questions never appear because they are in no one's reached set. The Insights UI renders a two-layer bar (reached vs answered) with the worst-drop question highlighted.

**Tech Stack:** Drizzle/Postgres (API), Express 5 public routes, Zod (shared schemas), React 19 renderer, TanStack Query, Tailwind v4, Vitest (shared unit tests only — see Testing Note).

**Testing Note:** `packages/shared` has Vitest (`results/summarize.test.ts`); `apps/web` has **no** test runner and `apps/api` has **no** DB test harness. Therefore the only automated tests in this plan are unit tests for the pure `buildFunnel` aggregator in `packages/shared`. The DB-backed service, the public endpoint, the renderer hook, and the UI are verified by `pnpm -r typecheck`, `pnpm build`, `pnpm -r lint`, and a final manual end-to-end check using the local Playwright flow (seeded login, dev ports per the project's E2E conventions). Do not invent a DB/web test harness — that is out of scope.

**Conventions to follow:**
- Relative imports are **extensionless** (moduleResolution Bundler).
- `packages/shared` uses raw-TS exports (no build step); changes are picked up directly.
- Migrations: edit schema, run `pnpm --filter @qub/api db:generate` (drizzle-kit, snake_case casing) to emit `apps/api/drizzle/0008_*.sql` + snapshot, then `pnpm --filter @qub/api db:migrate` to apply.
- Run all package-manager commands from the repo root (`c:\Projects\CE\QubForms`).

---

## File Structure

**Create:**
- `packages/shared/src/results/funnel.ts` — pure `buildFunnel` aggregator + `FunnelFieldInput` type.
- `packages/shared/src/results/funnel.test.ts` — unit tests for `buildFunnel`.
- `apps/api/drizzle/0008_*.sql` + `apps/api/drizzle/meta/0008_snapshot.json` — generated migration (do not hand-write).

**Modify:**
- `packages/shared/src/results/types.ts` — extend `FunnelStep`.
- `packages/shared/src/results/index.ts` — export `./funnel`.
- `packages/shared/src/schemas/public.ts` — add `fieldViewsSchema`.
- `apps/api/src/db/schema/responses.ts` — add `responseFieldViews` table.
- `apps/api/src/services/public.service.ts` — add `recordFieldViews`.
- `apps/api/src/controllers/public.controller.ts` — add `recordFieldViews` handler.
- `apps/api/src/routes/public.routes.ts` — add the `field-views` route.
- `apps/api/src/services/results.service.ts` — rework funnel queries to use reach/answered over partial+completed and call `buildFunnel`.
- `apps/web/src/features/public/api.ts` — add `fieldViewsBeacon`.
- `apps/web/src/features/public/useResponsePipeline.ts` — add reach buffering + flush + `onReach`.
- `apps/web/src/renderer/FormFlow.tsx` — add `onReach` to `FormFlowHandlers`, fire on reaching a question.
- `apps/web/src/features/results/InsightsView.tsx` — two-layer drop-off bar.

---

## Task 1: Pure funnel aggregator in `packages/shared` (TDD)

This is the only TDD task. The aggregator is the brain of the feature: it filters to answer-collecting fields, maps reach/answer counts, and computes drop-off. Both the API service and the tests depend on it.

**Files:**
- Modify: `packages/shared/src/results/types.ts`
- Create: `packages/shared/src/results/funnel.ts`
- Create: `packages/shared/src/results/funnel.test.ts`
- Modify: `packages/shared/src/results/index.ts`

- [ ] **Step 1: Extend the `FunnelStep` DTO**

In `packages/shared/src/results/types.ts`, replace the existing `FunnelStep` interface (the one with only `answered`) with:

```ts
export interface FunnelStep {
  fieldRef: string;
  title: string;
  type: FieldType;
  /** Responses (partial + completed) that actually reached this question. */
  reached: number;
  /** Responses (partial + completed) that answered this question. */
  answered: number;
  /** reached − answered: responses that saw this question but abandoned at it. */
  dropOff: number;
  /** dropOff / reached, as a 0–100 percentage. */
  dropOffRate: number;
}
```

(`FieldType` is already imported at the top of this file.)

- [ ] **Step 2: Write the failing test**

Create `packages/shared/src/results/funnel.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildFunnel, type FunnelFieldInput } from "./funnel";

const fields: FunnelFieldInput[] = [
  { ref: "q1", title: "Your name", type: "short_text" },
  { ref: "q2", title: "", type: "email" },
  { ref: "intro", title: "Welcome blurb", type: "statement" }, // collectsAnswer === false
  { ref: "q3", title: "Feedback", type: "long_text" },
];

describe("buildFunnel", () => {
  it("drops non-answer fields (statement) from the funnel", () => {
    const steps = buildFunnel(fields, new Map(), new Map());
    expect(steps.map((s) => s.fieldRef)).toEqual(["q1", "q2", "q3"]);
  });

  it("falls back to the type label when the field has no title", () => {
    const steps = buildFunnel(fields, new Map(), new Map());
    expect(steps.find((s) => s.fieldRef === "q2")?.title).toBe("Email");
  });

  it("computes dropOff and dropOffRate from reached − answered", () => {
    const reached = new Map([["q1", 100], ["q2", 80], ["q3", 60]]);
    const answered = new Map([["q1", 95], ["q2", 60], ["q3", 60]]);
    const steps = buildFunnel(fields, reached, answered);
    const q2 = steps.find((s) => s.fieldRef === "q2")!;
    expect(q2.reached).toBe(80);
    expect(q2.answered).toBe(60);
    expect(q2.dropOff).toBe(20);
    expect(q2.dropOffRate).toBe(25); // 20 / 80
  });

  it("never reports negative drop-off and treats missing refs as zero", () => {
    const steps = buildFunnel(fields, new Map(), new Map([["q1", 5]]));
    const q1 = steps.find((s) => s.fieldRef === "q1")!;
    expect(q1.reached).toBe(0);
    expect(q1.answered).toBe(5);
    expect(q1.dropOff).toBe(0); // clamped, not -5
    expect(q1.dropOffRate).toBe(0); // reached === 0 → 0, no divide-by-zero
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm --filter @qub/shared exec vitest run results/funnel.test.ts`
Expected: FAIL — cannot resolve `./funnel` / `buildFunnel is not a function`.

- [ ] **Step 4: Implement the aggregator**

Create `packages/shared/src/results/funnel.ts`:

```ts
import type { FieldType } from "../constants";
import { FIELD_REGISTRY } from "../fields/registry";
import type { FunnelStep } from "./types";

export interface FunnelFieldInput {
  ref: string;
  title: string;
  type: FieldType;
}

/**
 * Build the drop-off funnel from canonical-ordered fields plus reach/answer
 * counts keyed by field ref. Non-answer fields (statement, question_group) are
 * excluded. Logic-skipped questions naturally show low `reached` because reach
 * is recorded path-aware, so they never masquerade as drop-off.
 */
export function buildFunnel(
  fields: FunnelFieldInput[],
  reachedByRef: Map<string, number>,
  answeredByRef: Map<string, number>,
): FunnelStep[] {
  return fields
    .filter((f) => FIELD_REGISTRY[f.type].collectsAnswer)
    .map((f) => {
      const reached = reachedByRef.get(f.ref) ?? 0;
      const answered = answeredByRef.get(f.ref) ?? 0;
      const dropOff = Math.max(reached - answered, 0);
      return {
        fieldRef: f.ref,
        title: f.title || FIELD_REGISTRY[f.type].label,
        type: f.type,
        reached,
        answered,
        dropOff,
        dropOffRate: reached > 0 ? Math.round((dropOff / reached) * 100) : 0,
      };
    });
}
```

- [ ] **Step 5: Export from the results barrel**

In `packages/shared/src/results/index.ts`, add after the existing exports:

```ts
export * from "./funnel";
```

- [ ] **Step 6: Run the test to verify it passes**

Run: `pnpm --filter @qub/shared exec vitest run results/funnel.test.ts`
Expected: PASS — 4 tests green.

- [ ] **Step 7: Typecheck shared**

Run: `pnpm --filter @qub/shared typecheck`
Expected: no errors. (If `@qub/shared` has no `typecheck` script, run `pnpm -r typecheck` and confirm shared compiles.)

- [ ] **Step 8: Commit**

```bash
git add packages/shared/src/results/funnel.ts packages/shared/src/results/funnel.test.ts packages/shared/src/results/types.ts packages/shared/src/results/index.ts
git commit -m "feat(shared): drop-off funnel aggregator with reached/answered metrics"
```

---

## Task 2: Zod schema for the reach ingest endpoint

**Files:**
- Modify: `packages/shared/src/schemas/public.ts`

- [ ] **Step 1: Add `fieldViewsSchema`**

In `packages/shared/src/schemas/public.ts`, add after the `eventSchema` block:

```ts
export const fieldViewsSchema = z.object({
  fieldRefs: z.array(z.string().min(1).max(120)).min(1).max(200),
});
export type FieldViewsInput = z.infer<typeof fieldViewsSchema>;
```

(The `max(200)` bounds a single beacon payload; a respondent cannot legitimately reach more questions than a form has.)

- [ ] **Step 2: Typecheck shared**

Run: `pnpm -r typecheck`
Expected: shared compiles (the new export is unused so far — that's fine).

- [ ] **Step 3: Commit**

```bash
git add packages/shared/src/schemas/public.ts
git commit -m "feat(shared): add fieldViewsSchema for reach ingest"
```

---

## Task 3: `response_field_views` table + migration

**Files:**
- Modify: `apps/api/src/db/schema/responses.ts`
- Create (generated): `apps/api/drizzle/0008_*.sql`, `apps/api/drizzle/meta/0008_snapshot.json`

- [ ] **Step 1: Add the table to the schema**

In `apps/api/src/db/schema/responses.ts`, append after the `formViewEvents` table definition (the file already imports `index`, `pgTable`, `text`, `timestamp`, `unique`, `uuid` — no import changes needed):

```ts
export const responseFieldViews = pgTable(
  "response_field_views",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    responseId: uuid("response_id")
      .notNull()
      .references(() => responses.id, { onDelete: "cascade" }),
    fieldRef: text("field_ref").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("response_field_views_response_field_unique").on(t.responseId, t.fieldRef),
    index("response_field_views_response_idx").on(t.responseId),
  ],
);
```

(`response_field_views` is exported via the existing `export * from "./responses"` in `apps/api/src/db/schema/index.ts` — no barrel edit needed.)

- [ ] **Step 2: Generate the migration**

Run: `pnpm --filter @qub/api db:generate`
Expected: drizzle-kit prints a new migration, creating `apps/api/drizzle/0008_<name>.sql` and `apps/api/drizzle/meta/0008_snapshot.json`. Open the `.sql` and confirm it `CREATE TABLE "response_field_views"` with the FK, unique constraint, and index — and that it contains no unexpected drops of other tables.

- [ ] **Step 3: Apply the migration**

Run: `pnpm --filter @qub/api db:migrate`
Expected: `✅ Migrations applied.`

- [ ] **Step 4: Typecheck API**

Run: `pnpm --filter @qub/api typecheck`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/db/schema/responses.ts apps/api/drizzle/
git commit -m "feat(api): add response_field_views table + migration"
```

---

## Task 4: Reach ingest service, controller, route

**Files:**
- Modify: `apps/api/src/services/public.service.ts`
- Modify: `apps/api/src/controllers/public.controller.ts`
- Modify: `apps/api/src/routes/public.routes.ts`

- [ ] **Step 1: Add the service function**

In `apps/api/src/services/public.service.ts`, add `responseFieldViews` to the schema import block (it currently imports `answers, fields as fieldsTable, formViewEvents, forms, hiddenFields as hiddenFieldsTable, responses`):

```ts
import {
  answers,
  fields as fieldsTable,
  formViewEvents,
  forms,
  hiddenFields as hiddenFieldsTable,
  responseFieldViews,
  responses,
} from "../db/schema/index";
```

Then add this function near `recordEvent` (end of file):

```ts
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
```

- [ ] **Step 2: Add the controller handler**

In `apps/api/src/controllers/public.controller.ts`, add after `recordEvent`:

```ts
export async function recordFieldViews(req: Request, res: Response) {
  await publicService.recordFieldViews(
    String(req.params.responseId),
    req.body.fieldRefs,
  );
  res.status(204).end();
}
```

- [ ] **Step 3: Add the route**

In `apps/api/src/routes/public.routes.ts`, add `fieldViewsSchema` to the `@qub/shared` import, then register the route after the `events` route:

```ts
import {
  eventSchema,
  fieldViewsSchema,
  patchAnswersSchema,
  startResponseSchema,
  submitResponseSchema,
} from "@qub/shared";
```

```ts
publicRouter.post(
  "/responses/:responseId/field-views",
  publicIngestLimiter,
  validate({ params: responseParams, body: fieldViewsSchema }),
  asyncHandler(ctrl.recordFieldViews),
);
```

- [ ] **Step 4: Typecheck API**

Run: `pnpm --filter @qub/api typecheck`
Expected: no errors.

- [ ] **Step 5: Manually verify the endpoint accepts a batch**

Start the API (`pnpm --filter @qub/api dev`) and, against a real partial `responseId` from a live form submission, run:

```bash
curl -i -X POST http://localhost:3000/api/public/responses/<responseId>/field-views \
  -H "Content-Type: application/json" -d '{"fieldRefs":["q1","q2"]}'
```

Expected: `HTTP/1.1 204`. A second identical call also returns 204 and inserts no duplicate rows (verify via `pnpm --filter @qub/api db:studio` or a `select count(*)`). An unknown UUID returns 204 with no rows. (Use the API port from the project's E2E conventions if not 3000.)

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/services/public.service.ts apps/api/src/controllers/public.controller.ts apps/api/src/routes/public.routes.ts
git commit -m "feat(api): public endpoint to record per-question reach"
```

---

## Task 5: Rework `getInsights` to compute real drop-off

**Files:**
- Modify: `apps/api/src/services/results.service.ts`

- [ ] **Step 1: Import the aggregator and the new table**

In `apps/api/src/services/results.service.ts`, add `buildFunnel` to the `@qub/shared` import (alongside `FIELD_REGISTRY`, `byPosition`, etc.) and add `responseFieldViews` to the `../db/schema/index` import block (which currently imports `answers as answersTable, fields as fieldsTable, formVariables, formViewEvents, hiddenFields as hiddenFieldsTable, responses`):

```ts
import {
  buildFunnel,
  // ...existing named imports...
} from "@qub/shared";
```

```ts
import {
  answers as answersTable,
  fields as fieldsTable,
  formVariables,
  formViewEvents,
  hiddenFields as hiddenFieldsTable,
  responseFieldViews,
  responses,
} from "../db/schema/index";
```

- [ ] **Step 2: Replace the funnel query and assembly**

In `getInsights`, the `Promise.all` currently has a `funnelRows` query filtered to `status = 'completed'`. Replace that single query with **two** queries — `answeredRows` (partial + completed) and `reachedRows` — and update the assembly.

Change the destructured array and queries so the `Promise.all` reads:

```ts
const [eventRows, [agg], series, answeredRows, reachedRows, fields] = await Promise.all([
  db
    .select({ kind: formViewEvents.kind, n: sql<number>`cast(count(*) as int)` })
    .from(formViewEvents)
    .where(eq(formViewEvents.formId, formId))
    .groupBy(formViewEvents.kind),
  db
    .select({
      completed: sql<number>`cast(count(*) filter (where ${responses.status} = 'completed') as int)`,
      avg: sql<number>`coalesce(avg(${responses.durationSeconds}) filter (where ${responses.status} = 'completed'), 0)`,
    })
    .from(responses)
    .where(eq(responses.formId, formId)),
  db
    .select({
      date: sql<string>`to_char(${responses.submittedAt}, 'YYYY-MM-DD')`,
      n: sql<number>`cast(count(*) as int)`,
    })
    .from(responses)
    .where(and(eq(responses.formId, formId), eq(responses.status, "completed")))
    .groupBy(sql`to_char(${responses.submittedAt}, 'YYYY-MM-DD')`)
    .orderBy(sql`to_char(${responses.submittedAt}, 'YYYY-MM-DD')`),
  // answered: distinct responses (partial + completed) that answered each field
  db
    .select({
      fieldRef: answersTable.fieldRef,
      n: sql<number>`cast(count(distinct ${answersTable.responseId}) as int)`,
    })
    .from(answersTable)
    .innerJoin(responses, eq(responses.id, answersTable.responseId))
    .where(eq(responses.formId, formId))
    .groupBy(answersTable.fieldRef),
  // reached: distinct responses that viewed each field (path-aware)
  db
    .select({
      fieldRef: responseFieldViews.fieldRef,
      n: sql<number>`cast(count(distinct ${responseFieldViews.responseId}) as int)`,
    })
    .from(responseFieldViews)
    .innerJoin(responses, eq(responses.id, responseFieldViews.responseId))
    .where(eq(responses.formId, formId))
    .groupBy(responseFieldViews.fieldRef),
  orderedFields(formId),
]);
```

Then replace the old `answeredByRef`/`funnel` block (the `const funnel = fields.filter(...).map(...)`) with:

```ts
const answeredByRef = new Map(answeredRows.map((r) => [r.fieldRef, r.n]));
const reachedByRef = new Map(reachedRows.map((r) => [r.fieldRef, r.n]));

const funnel = buildFunnel(
  fields.map((f) => ({ ref: f.ref, title: f.title, type: f.type })),
  reachedByRef,
  answeredByRef,
);
```

Leave the `return { views, starts, submissions, completionRate, avgDurationSeconds, timeSeries, funnel }` object as-is — `funnel` now holds the richer `FunnelStep[]`.

- [ ] **Step 3: Typecheck API**

Run: `pnpm --filter @qub/api typecheck`
Expected: no errors. (If TS complains that `FIELD_REGISTRY` is now unused in this file, remove it from the import.)

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/services/results.service.ts
git commit -m "feat(api): insights funnel measures reached vs answered drop-off"
```

---

## Task 6: `fieldViewsBeacon` client method

**Files:**
- Modify: `apps/web/src/features/public/api.ts`

- [ ] **Step 1: Add the beacon sender**

In `apps/web/src/features/public/api.ts`, add a `fieldViewsBeacon` method to the `publicApi` object. It uses `navigator.sendBeacon` (not `req`/`fetch`) so it survives page unload. Same-origin (`/api/public/...`), so an `application/json` Blob needs no CORS preflight.

```ts
  /** Fire-and-forget reach beacon; survives page unload (drop-off analytics). */
  fieldViewsBeacon: (responseId: string, fieldRefs: string[]): void => {
    if (fieldRefs.length === 0) return;
    const url = `${BASE}/responses/${responseId}/field-views`;
    const blob = new Blob([JSON.stringify({ fieldRefs })], {
      type: "application/json",
    });
    try {
      navigator.sendBeacon(url, blob);
    } catch {
      // best-effort analytics; never disrupt the respondent
    }
  },
```

- [ ] **Step 2: Typecheck web**

Run: `pnpm --filter @qub/web typecheck`
Expected: no errors. (`fieldViewsBeacon` is unused so far — fine.)

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/features/public/api.ts
git commit -m "feat(web): sendBeacon client for per-question reach"
```

---

## Task 7: Reach buffering + flush in the response pipeline

The response lifecycle (responseId, `ensureResponse`, mode gating) already lives in `useResponsePipeline`, so reach tracking belongs here rather than in a separate hook fighting over the same `responseId` ref. The hook gains an `onReach` handler plus a buffer that flushes on a debounce, whenever the response gets created, and on page unload.

**Files:**
- Modify: `apps/web/src/features/public/useResponsePipeline.ts`

- [ ] **Step 1: Add reach state refs and a flush function**

In `useResponsePipeline`, after the existing refs (`responseId`, `starting`, `buffer`, `flushTimer`, `storageKey`), add:

```ts
  const reachBuffer = React.useRef<Set<string>>(new Set());
  const reachTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flushReach = React.useCallback(() => {
    const id = responseId.current;
    if (!id || reachBuffer.current.size === 0) return; // keep buffer until a response exists
    const refs = [...reachBuffer.current];
    reachBuffer.current.clear();
    publicApi.fieldViewsBeacon(id, refs);
  }, []);
```

- [ ] **Step 2: Flush reach on page unload (live only)**

Extend the existing mount `useEffect` (the one that fires the `view` beacon when `mode === "live"`). Register a `pagehide`/`visibilitychange` listener that drains reach via `sendBeacon`, and clean it up on unmount. Replace that effect body with:

```ts
  React.useEffect(() => {
    if (mode !== "live") return;
    publicApi.event(form.slug, "view", deviceType());
    if (form.settings.allowMultipleSubmissionsPerDevice) {
      const saved = localStorage.getItem(storageKey);
      if (saved) responseId.current = saved;
    }
    const onHide = () => {
      if (document.visibilityState === "hidden") flushReach();
    };
    window.addEventListener("pagehide", flushReach);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", flushReach);
      document.removeEventListener("visibilitychange", onHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
```

- [ ] **Step 3: Drain pre-response reach once the response is created**

In `ensureResponse`, after `localStorage.setItem(storageKey, id)` and the `start` beacon, drain any reach buffered before the response existed (e.g. the first question). Update the `.then(...)` body to:

```ts
        .then(({ responseId: id }) => {
          responseId.current = id;
          localStorage.setItem(storageKey, id);
          publicApi.event(form.slug, "start", deviceType());
          flushReach();
          return id;
        });
```

Add `flushReach` to the `ensureResponse` `useCallback` dependency array (alongside `form.slug`, `form.hiddenFields`, `storageKey`).

- [ ] **Step 4: Expose the `onReach` handler**

In the returned live handlers object (the one with `onStart`, `onSaveAnswer`, `onSubmit`), add:

```ts
    onReach: (fieldRef: string) => {
      reachBuffer.current.add(fieldRef);
      clearTimeout(reachTimer.current);
      reachTimer.current = setTimeout(() => flushReach(), 1500);
    },
```

(Preview mode still returns `{}` above this, so preview emits no reach — matching the spec.)

- [ ] **Step 5: Typecheck web**

Run: `pnpm --filter @qub/web typecheck`
Expected: an error that `onReach` is not assignable to `FormFlowHandlers` (the type is extended in Task 8). This confirms the wiring is connected; proceed to Task 8 before re-checking.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/features/public/useResponsePipeline.ts
git commit -m "feat(web): buffer and beacon per-question reach in response pipeline"
```

---

## Task 8: Fire `onReach` from the renderer

**Files:**
- Modify: `apps/web/src/renderer/FormFlow.tsx`

- [ ] **Step 1: Extend the handler type**

In `apps/web/src/renderer/FormFlow.tsx`, add `onReach` to the `FormFlowHandlers` interface:

```ts
export interface FormFlowHandlers {
  /** Fired once on first interaction (start the partial response). */
  onStart?: () => void;
  /** Fired when a question is actually shown (drop-off reach tracking). */
  onReach?: (fieldRef: string) => void;
  /** Debounced partial save of a single answer. */
  onSaveAnswer?: (fieldRef: string, value: AnswerValue | null) => void;
  /** Finalize; resolves with the ending to show + redirect. */
  onSubmit?: (
    answers: { fieldRef: string; value: AnswerValue }[],
  ) => Promise<{ endingRef: string; redirectUrl: string | null } | void>;
}
```

- [ ] **Step 2: Fire `onReach` when a question becomes visible**

A question is visible only when not on the welcome screen and not on an ending. Add this effect inside the `FormFlow` component, after `currentField`/`currentRef` are derived (near the `recallValues` memo). The `handlers` object is read through a ref to avoid re-firing when the parent re-creates it:

```ts
  const handlersRef = React.useRef(handlers);
  handlersRef.current = handlers;

  React.useEffect(() => {
    if (onWelcome || ending || !currentRef) return;
    handlersRef.current.onReach?.(currentRef);
  }, [currentRef, onWelcome, ending]);
```

(Reaching is keyed on `currentRef`, so back-navigation re-fires for an already-seen ref — harmless: the server dedupes via the unique constraint and the client buffer is a `Set`.)

- [ ] **Step 3: Typecheck web**

Run: `pnpm --filter @qub/web typecheck`
Expected: no errors (the Task 7 error is now resolved).

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/renderer/FormFlow.tsx
git commit -m "feat(web): emit reach event when a question is shown"
```

---

## Task 9: Two-layer drop-off UI

**Files:**
- Modify: `apps/web/src/features/results/InsightsView.tsx`

- [ ] **Step 1: Replace the `Funnel` component and its call site**

In `apps/web/src/features/results/InsightsView.tsx`, change the call site inside the "Question drop-off" `Section` from `<Funnel data={data} />` to `<Funnel steps={data.funnel} />`, then replace the entire existing `Funnel` function with:

```tsx
function Funnel({ steps }: { steps: InsightsDto["funnel"] }) {
  const maxReached = Math.max(...steps.map((s) => s.reached), 1);
  const worstRef = steps.reduce(
    (acc, s) => (s.dropOff > acc.drop ? { ref: s.fieldRef, drop: s.dropOff } : acc),
    { ref: "", drop: 0 },
  ).ref;

  return (
    <div className="space-y-3">
      {steps.map((step, i) => {
        const trackPct = Math.round((step.reached / maxReached) * 100);
        const answeredPct = step.reached > 0 ? (step.answered / step.reached) * 100 : 0;
        const isWorst = step.fieldRef === worstRef && step.dropOff > 0;
        return (
          <div key={step.fieldRef} className="flex items-center gap-3">
            <span className="w-6 shrink-0 text-right text-xs text-muted">{i + 1}</span>
            <span className="w-48 shrink-0 truncate text-sm text-ink" title={step.title}>
              {step.title}
            </span>
            <div className="h-6 flex-1 overflow-hidden rounded bg-canvas">
              {/* faint track = reached; filled portion = answered */}
              <div
                className="h-full rounded bg-brand/20"
                style={{ width: `${Math.max(trackPct, 2)}%` }}
              >
                <div
                  className="flex h-full items-center justify-end rounded bg-brand px-2 text-xs font-medium text-brand-fg"
                  style={{ width: `${Math.max(answeredPct, 8)}%` }}
                >
                  {step.answered}
                </div>
              </div>
            </div>
            <span
              className={cn(
                "w-20 shrink-0 text-right text-xs",
                isWorst ? "font-semibold text-amber-600" : "text-muted",
              )}
              title={`${step.dropOff} of ${step.reached} reached dropped off`}
            >
              {step.dropOffRate}% drop
            </span>
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Add the `cn` import**

At the top of `InsightsView.tsx`, add:

```ts
import { cn } from "@/lib/cn";
```

(`cn` is the project's class-merge helper, already used across the web app, e.g. in `FormFlow.tsx`.)

- [ ] **Step 3: Typecheck and lint web**

Run: `pnpm --filter @qub/web typecheck && pnpm --filter @qub/web lint`
Expected: no errors. (If lint flags the `i` index key or unused vars, address inline.)

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/features/results/InsightsView.tsx
git commit -m "feat(web): two-layer reached/answered drop-off funnel UI"
```

---

## Task 10: Full verification

**Files:** none (verification only).

- [ ] **Step 1: Monorepo typecheck, build, lint**

Run: `pnpm -r typecheck && pnpm build && pnpm -r lint`
Expected: all green.

- [ ] **Step 2: Run shared unit tests**

Run: `pnpm --filter @qub/shared exec vitest run`
Expected: PASS, including `results/funnel.test.ts`.

- [ ] **Step 3: Manual end-to-end check**

Using the project's local Playwright/E2E flow (dev ports + seeded login per the team's E2E conventions):
1. Open a published form's public renderer. Answer the first one or two questions, then **close the tab** without finishing.
2. Repeat 2–3 times, abandoning at different questions; complete the form fully at least once.
3. Sign in, open the form's **Results → Insights** tab.

Expected: the "Question drop-off" section shows `reached` tracks that **taper** at the questions where you bailed; the answered fill is shorter than the track on abandoned questions; the question with the largest `dropOff` is highlighted in amber. Confirm a question skipped by logic (if the form has branching) does **not** show as a false drop-off.

- [ ] **Step 4: Confirm reach rows landed**

Via `pnpm --filter @qub/api db:studio` (or a SQL client), confirm `response_field_views` has rows for the abandoned sessions, including the last question reached before each tab close (this validates the `pagehide` `sendBeacon`).

- [ ] **Step 5: Final commit (if any verification fixes were made)**

```bash
git add -A
git commit -m "fix: drop-off analytics verification follow-ups"
```

---

## Self-Review Notes (for the implementer)

- **Spec coverage:** schema (Task 3); capture/sendBeacon/pagehide (Tasks 6–8); ingest endpoint (Task 4); reached/answered/dropOff DTO + partial+completed aggregation + logic-skip handling (Tasks 1, 5); two-layer UI with worst-drop highlight (Task 9); edge cases: back-nav idempotency (unique constraint + Set), resume (persisted rows), preview/draft (no-op handlers), deleted field (orphan refs unmatched by `orderedFields`) — all covered.
- **Type consistency:** `buildFunnel(fields, reachedByRef, answeredByRef)`, `FunnelFieldInput { ref, title, type }`, `FunnelStep { fieldRef, title, type, reached, answered, dropOff, dropOffRate }`, `fieldViewsSchema { fieldRefs }`, `recordFieldViews(responseId, fieldRefs)`, `fieldViewsBeacon(responseId, fieldRefs)`, and `onReach(fieldRef)` are used identically across every task.
- **Deferred (out of scope, per spec):** device/segment breakdown, date-range filtering, time-on-question (the `occurred_at` column is reserved for it), realtime funnel updates.
