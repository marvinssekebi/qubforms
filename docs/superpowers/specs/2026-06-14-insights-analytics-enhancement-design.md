# Insights Analytics Enhancement — Design

**Date:** 2026-06-14
**Status:** Approved (design); ready for implementation planning
**Scope:** Enrich the existing Workspace Insights page (built in Spec B) with more analytics and a beautiful redesign. Single page; backend change is `getWorkspaceInsights` gaining a `period` arg + a richer return shape. No schema changes.

## Problem

The current Workspace Insights page ([_app.workspaces.$wsSlug.insights.tsx](apps/web/src/routes/_app.workspaces.$wsSlug.insights.tsx)) shows five stat cards, a single submissions line, and a top-forms list. The user wants richer analytics and a polished visual treatment. All additions are computable from data already captured: `form_view_events` (`kind`, `occurredAt`, `deviceType`), `responses` (`status`, `submittedAt`, `durationSeconds`, `metadata.referer`/`deviceType`), and `forms`.

## Decisions (from brainstorming)

1. **Blocks to add (all six):** period deltas on KPI cards, conversion funnel, device-breakdown donut, views-vs-submissions trend (gradient area, two series), top sources/referrers, top-forms with inline bars. The existing five stat cards + submissions chart are subsumed by the redesign.
2. **Period control:** segmented `7d / 30d / 90d / All time`, default **30d**. Everything respects the selected window; deltas compare to the immediately preceding equal window; `all` hides deltas.
3. No schema changes; reuse `form_view_events`, `responses`, `forms`.
4. Visual execution uses the **frontend-design** skill during implementation.

## Period semantics

`InsightsPeriod = "7d" | "30d" | "90d" | "all"`.

- N-day window: `current = [now − N days, now]`, `previous = [now − 2N days, now − N days]`.
- `deltaPct = prev > 0 ? round(((curr − prev) / prev) * 100) : null` (null when no prior baseline).
- `all`: no date filter; **all deltas are `null`** (chips hidden); `previous` queries skipped.

## Architecture

### Backend — `getWorkspaceInsights(workspaceId, period)` (`results.service.ts`)

Signature changes from `(workspaceId)` to `(workspaceId, period: InsightsPeriod)`. Resolve non-trashed form ids once (`forms` where `workspaceId` + `isNull(deletedAt)`). Empty workspace → zeroed shape with empty arrays. All metric queries filter to the window:

- **Events** (`form_view_events`): filter `occurredAt` in window; `kind='view'`→views, `kind='start'`→starts. Grouped device counts use the same window.
- **Submissions** (`responses`): `status='completed'` filtered by `submittedAt` in window; count + `avg(durationSeconds)`.
- **KPIs with deltas:** run the views/starts/submissions/completionRate aggregates for the current window and (unless `all`) the previous window; compute `deltaPct` per metric. `avgDurationSeconds` has no delta (plain number).
- **Funnel:** `{ views, starts, submissions }` for the current window (drop-off % derived client-side).
- **Devices:** `form_view_events` grouped by `coalesce(deviceType,'unknown')` in window → `{ device, count }[]`.
- **Trend:** per-day views (`form_view_events kind='view'`, `to_char(occurredAt,'YYYY-MM-DD')`) and per-day submissions (completed responses, `to_char(submittedAt,...)`), merged into `{ date, views, submissions }[]` ordered by date (union of dates, missing side = 0).
- **Top sources:** completed responses in window grouped by `metadata->>'referer'`; `null`/empty → `"Direct"`; order count desc, limit 6.
- **Top forms:** per-form completed-vs-total in window joined to `forms.title`, ordered by responses desc, limit 10.

A `window` helper returns `{ from: Date } | null` for the current window and the previous window bounds; `all` → `null` (no filter). Date filters are applied with `gte/lt` only when the window is non-null.

### Shared DTO (`packages/shared/src/dto.ts`)

```ts
export type InsightsPeriod = "7d" | "30d" | "90d" | "all";
export interface MetricWithDelta {
  value: number;
  deltaPct: number | null; // null when period === "all" or no prior baseline
}
export interface WorkspaceInsightsDto {
  period: InsightsPeriod;
  totals: {
    views: MetricWithDelta;
    starts: MetricWithDelta;
    submissions: MetricWithDelta;
    completionRate: MetricWithDelta;
    avgDurationSeconds: number;
  };
  funnel: { views: number; starts: number; submissions: number };
  devices: { device: string; count: number }[];
  timeSeries: { date: string; views: number; submissions: number }[];
  topSources: { source: string; count: number }[];
  topForms: { id: string; title: string; responses: number; completionRate: number }[];
}
```

This replaces the previous (simpler) `WorkspaceInsightsDto` shape from Spec B; the web page is the only consumer.

### Pure helpers (unit-tested, in `results.service` or a small `insights-util.ts`)

- `insightsWindow(period, now): { from: Date; prevFrom: Date; prevTo: Date } | null` — `null` for `all`.
- `deltaPct(curr: number, prev: number): number | null`.
- `normalizeSource(referer: string | null | undefined): string` — empty/null → `"Direct"`; otherwise hostname (strip protocol/path) for grouping legibility.

### Endpoint

`GET /api/workspaces/:id/insights?period=30d` — member+ (router `requireWorkspace`). Validate `period` with `validate({ query: z.object({ period: z.enum(["7d","30d","90d","all"]).default("30d") }) })`; controller passes it through.

### Web — `_app.workspaces.$wsSlug.insights.tsx` (redesign)

- **Period control:** segmented native `<button>`s (7d/30d/90d/All), selection in route search param `?period=` (so it's shareable/back-button friendly) or local state — local state is sufficient; use `React.useState<InsightsPeriod>("30d")`.
- **KPI cards:** value + delta chip (▲ green / ▼ red / hidden when `deltaPct === null`).
- **Funnel:** three labeled CSS bars with drop-off %.
- **Device donut:** recharts `PieChart` with `innerRadius` + legend.
- **Trend:** recharts `AreaChart`, two series (views, submissions) with a gradient fill on submissions.
- **Top forms:** ranked rows with an inline completion bar, linking to `/form/$formId/results`.
- **Top sources:** simple ranked list.
- Hook `useWorkspaceInsights(workspaceId, period)` (queryKey includes period); `api` method takes `period`.
- Visual polish via the **frontend-design** skill (spacing, hierarchy, color use, card treatment).

## Error / edge handling

- Empty workspace / no events → zeroed KPIs (deltas null), empty funnel (zeros), empty arrays render friendly empty states.
- `period=all` → no deltas; trend spans all dates present.
- Divide-by-zero guarded in `completionRate` and `deltaPct`.
- Unknown/old events with `deviceType = null` bucket as `"unknown"`.
- Invalid `period` query value → zod default `30d` (no error).

## Testing

**Unit (vitest, api):** `insightsWindow` (boundaries for 7/30/90, `null` for all), `deltaPct` (positive/negative/zero-baseline → null), `normalizeSource` (null→Direct, URL→host).

**Playwright** (extend `insights-integrations-test.mjs` or a focused script): load Insights → assert KPI cards, funnel, device section, trend chart, top-forms, and top-sources render; click a period button (e.g., 7d) and assert the page updates (a known heading/section still present after refetch). Mirrors existing live-stack pattern.

## Build sequence (high level)

1. Shared DTO update (`InsightsPeriod`, `MetricWithDelta`, expanded `WorkspaceInsightsDto`).
2. Pure helpers + their unit tests.
3. `getWorkspaceInsights(workspaceId, period)` rewrite (all blocks).
4. Endpoint query-param validation + controller passthrough.
5. Web api/hook take `period`.
6. Redesigned Insights page (frontend-design) with all blocks + period control.
7. Playwright + `pnpm -r typecheck` + web build sweep.

## Out of scope

Custom date ranges (calendar picker), CSV/export of workspace insights, per-device or per-source drill-down, real-time updates. Funnel/sources for partial (non-completed) responses beyond what events already imply.
```
