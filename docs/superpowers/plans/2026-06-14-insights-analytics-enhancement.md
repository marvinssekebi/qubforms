# Insights Analytics Enhancement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enrich Workspace Insights with a period filter (7/30/90/all), KPI deltas, a conversion funnel, a device-breakdown donut, a two-series trend, top sources, and top-forms bars — and make it beautiful.

**Architecture:** `getWorkspaceInsights(workspaceId, period)` returns an expanded `WorkspaceInsightsDto`; a `?period=` query param (zod-validated, default 30d) drives windowed aggregation over `form_view_events` (`occurredAt`,`deviceType`) and `responses` (`submittedAt`,`metadata`). The page is redesigned with recharts `AreaChart`/`PieChart` and the frontend-design aesthetic. No schema changes.

**Tech Stack:** Express 5 + Drizzle (api), React 19 + TanStack Query + recharts (web), vitest (pure helpers), Playwright (live stack). Verification: `pnpm --filter @qub/api typecheck` + `pnpm --filter @qub/web typecheck` per task; `pnpm --filter @qub/api test` for helpers.

**Conventions:** workspace route auth via `requireWorkspace`; `validate({ query })` for the period param; web `<Link to>` literal. Commit after each task. Dev servers + DB up for the Playwright task.

---

## File Structure

**Modify (shared):** `dto.ts` — replace `WorkspaceInsightsDto`, add `InsightsPeriod` + `MetricWithDelta`.
**Create (api):** `services/forms/insights-util.ts` + `insights-util.test.ts`.
**Modify (api):** `services/results.service.ts` (rewrite `getWorkspaceInsights`), `controllers/workspace.controller.ts` (pass period), `routes/workspaces.routes.ts` (validate query).
**Modify (web):** `features/insights/api.ts` + `hooks.ts` (take period), `routes/_app.workspaces.$wsSlug.insights.tsx` (redesign).
**Modify:** `apps/web/insights-integrations-test.mjs` (assert new blocks + period control).

---

### Task 1: Shared DTO

**Files:** Modify `packages/shared/src/dto.ts`

- [ ] **Step 1: Replace the `WorkspaceInsightsDto` block**

Find the existing `WorkspaceInsightsDto` (added in Spec B) and replace it with:

```ts
export type InsightsPeriod = "7d" | "30d" | "90d" | "all";

export interface MetricWithDelta {
  value: number;
  deltaPct: number | null; // null when period === "all" or no prior baseline
}

/** Cross-form analytics for the workspace Insights page. */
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

- [ ] **Step 2: Typecheck + commit**

Run: `pnpm --filter @qub/shared typecheck`
Expected: PASS (the api service + web page that consume the old shape will fail their own typechecks until Tasks 3/6 — that's fine, they're separate packages and later tasks).

```bash
git add packages/shared/src/dto.ts
git commit -m "feat(shared): expanded WorkspaceInsightsDto (period, deltas, funnel, devices, sources)"
```

---

### Task 2: Pure helpers + unit tests (TDD)

**Files:** Create `apps/api/src/services/forms/insights-util.ts`, `apps/api/src/services/forms/insights-util.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `apps/api/src/services/forms/insights-util.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { insightsWindow, deltaPct, normalizeSource } from "./insights-util";

describe("insightsWindow", () => {
  const now = new Date("2026-06-30T00:00:00.000Z");
  it("returns null for all-time", () => {
    expect(insightsWindow("all", now)).toBeNull();
  });
  it("computes a 7-day current + previous window", () => {
    const w = insightsWindow("7d", now)!;
    expect(w.from.toISOString()).toBe("2026-06-23T00:00:00.000Z");
    expect(w.prevFrom.toISOString()).toBe("2026-06-16T00:00:00.000Z");
    expect(w.prevTo.toISOString()).toBe("2026-06-23T00:00:00.000Z");
  });
  it("computes a 30-day window", () => {
    const w = insightsWindow("30d", now)!;
    expect(w.from.toISOString()).toBe("2026-05-31T00:00:00.000Z");
  });
});

describe("deltaPct", () => {
  it("returns null with no prior baseline", () => {
    expect(deltaPct(10, 0)).toBeNull();
  });
  it("computes a positive delta", () => {
    expect(deltaPct(110, 100)).toBe(10);
  });
  it("computes a negative delta", () => {
    expect(deltaPct(80, 100)).toBe(-20);
  });
});

describe("normalizeSource", () => {
  it("maps empty/null to Direct", () => {
    expect(normalizeSource(null)).toBe("Direct");
    expect(normalizeSource("")).toBe("Direct");
  });
  it("extracts the host from a URL", () => {
    expect(normalizeSource("https://www.google.com/search?q=x")).toBe("google.com");
  });
  it("falls back to the raw value when not a URL", () => {
    expect(normalizeSource("newsletter")).toBe("newsletter");
  });
});
```

- [ ] **Step 2: Run — verify fail**

Run: `pnpm --filter @qub/api test -- insights-util`
Expected: FAIL — cannot find `./insights-util`.

- [ ] **Step 3: Implement**

Create `apps/api/src/services/forms/insights-util.ts`:

```ts
import type { InsightsPeriod } from "@qub/shared";

const DAYS: Record<Exclude<InsightsPeriod, "all">, number> = { "7d": 7, "30d": 30, "90d": 90 };
const DAY_MS = 24 * 60 * 60 * 1000;

export interface InsightsWindow {
  from: Date;
  prevFrom: Date;
  prevTo: Date;
}

/** Current + previous comparison windows for a period; null for all-time. */
export function insightsWindow(period: InsightsPeriod, now: Date = new Date()): InsightsWindow | null {
  if (period === "all") return null;
  const n = DAYS[period];
  const from = new Date(now.getTime() - n * DAY_MS);
  return { from, prevFrom: new Date(now.getTime() - 2 * n * DAY_MS), prevTo: from };
}

/** Percentage change vs the previous window; null when there's no baseline. */
export function deltaPct(curr: number, prev: number): number | null {
  if (prev <= 0) return null;
  return Math.round(((curr - prev) / prev) * 100);
}

/** Human-friendly traffic source: host for URLs, "Direct" for empty. */
export function normalizeSource(referer: string | null | undefined): string {
  if (!referer || !referer.trim()) return "Direct";
  try {
    return new URL(referer).hostname.replace(/^www\./, "");
  } catch {
    return referer;
  }
}
```

- [ ] **Step 4: Run — verify pass**

Run: `pnpm --filter @qub/api test -- insights-util`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/services/forms/insights-util.ts apps/api/src/services/forms/insights-util.test.ts
git commit -m "feat(api): insights window/delta/source helpers + tests"
```

---

### Task 3: Rewrite `getWorkspaceInsights(workspaceId, period)`

**Files:** Modify `apps/api/src/services/results.service.ts`

- [ ] **Step 1: Update imports**

Add `InsightsPeriod`, `MetricWithDelta`, `WorkspaceInsightsDto` to the `@qub/shared` import (already has `WorkspaceInsightsDto`; add the two new ones). Add `gte`, `lt` to the drizzle import if missing (`and, asc, desc, eq, gte, inArray, isNull, lt, lte, sql`). Import the helpers:

```ts
import { insightsWindow, deltaPct, normalizeSource } from "./forms/insights-util";
```

- [ ] **Step 2: Replace the function body**

Replace the entire existing `getWorkspaceInsights` with:

```ts
export async function getWorkspaceInsights(
  workspaceId: string,
  period: InsightsPeriod,
): Promise<WorkspaceInsightsDto> {
  const formRows = await db
    .select({ id: forms.id, title: forms.title })
    .from(forms)
    .where(and(eq(forms.workspaceId, workspaceId), isNull(forms.deletedAt)));
  const ids = formRows.map((f) => f.id);
  const titleById = new Map(formRows.map((f) => [f.id, f.title]));

  const zeroMetric = { value: 0, deltaPct: null as number | null };
  if (ids.length === 0) {
    return {
      period,
      totals: { views: zeroMetric, starts: zeroMetric, submissions: zeroMetric, completionRate: zeroMetric, avgDurationSeconds: 0 },
      funnel: { views: 0, starts: 0, submissions: 0 },
      devices: [],
      timeSeries: [],
      topSources: [],
      topForms: [],
    };
  }

  const win = insightsWindow(period);

  // Window-bounded event counts (views/starts) for a [from,to) range, or all-time.
  async function eventCounts(from: Date | null, to: Date | null) {
    const filters = [inArray(formViewEvents.formId, ids)];
    if (from) filters.push(gte(formViewEvents.occurredAt, from));
    if (to) filters.push(lt(formViewEvents.occurredAt, to));
    const rows = await db
      .select({ kind: formViewEvents.kind, n: sql<number>`cast(count(*) as int)` })
      .from(formViewEvents)
      .where(and(...filters))
      .groupBy(formViewEvents.kind);
    const m = new Map(rows.map((r) => [r.kind, r.n]));
    return { views: m.get("view") ?? 0, starts: m.get("start") ?? 0 };
  }

  // Window-bounded completed-response count + avg duration.
  async function submissionAgg(from: Date | null, to: Date | null) {
    const filters = [inArray(responses.formId, ids), eq(responses.status, "completed")];
    if (from) filters.push(gte(responses.submittedAt, from));
    if (to) filters.push(lt(responses.submittedAt, to));
    const [row] = await db
      .select({
        completed: sql<number>`cast(count(*) as int)`,
        avg: sql<number>`coalesce(avg(${responses.durationSeconds}), 0)`,
      })
      .from(responses)
      .where(and(...filters));
    return { submissions: row?.completed ?? 0, avg: Number(row?.avg ?? 0) };
  }

  const curFrom = win?.from ?? null;
  const [curEvents, curSub, prevEvents, prevSub, deviceRows, viewSeries, subSeries, sourceRows, perForm] =
    await Promise.all([
      eventCounts(curFrom, null),
      submissionAgg(curFrom, null),
      win ? eventCounts(win.prevFrom, win.prevTo) : Promise.resolve({ views: 0, starts: 0 }),
      win ? submissionAgg(win.prevFrom, win.prevTo) : Promise.resolve({ submissions: 0, avg: 0 }),
      // devices (current window, views)
      (() => {
        const f = [inArray(formViewEvents.formId, ids)];
        if (curFrom) f.push(gte(formViewEvents.occurredAt, curFrom));
        return db
          .select({ device: sql<string>`coalesce(${formViewEvents.deviceType}, 'unknown')`, n: sql<number>`cast(count(*) as int)` })
          .from(formViewEvents)
          .where(and(...f))
          .groupBy(sql`coalesce(${formViewEvents.deviceType}, 'unknown')`);
      })(),
      // per-day views
      (() => {
        const f = [inArray(formViewEvents.formId, ids), eq(formViewEvents.kind, "view")];
        if (curFrom) f.push(gte(formViewEvents.occurredAt, curFrom));
        return db
          .select({ date: sql<string>`to_char(${formViewEvents.occurredAt}, 'YYYY-MM-DD')`, n: sql<number>`cast(count(*) as int)` })
          .from(formViewEvents)
          .where(and(...f))
          .groupBy(sql`to_char(${formViewEvents.occurredAt}, 'YYYY-MM-DD')`);
      })(),
      // per-day submissions
      (() => {
        const f = [inArray(responses.formId, ids), eq(responses.status, "completed")];
        if (curFrom) f.push(gte(responses.submittedAt, curFrom));
        return db
          .select({ date: sql<string>`to_char(${responses.submittedAt}, 'YYYY-MM-DD')`, n: sql<number>`cast(count(*) as int)` })
          .from(responses)
          .where(and(...f))
          .groupBy(sql`to_char(${responses.submittedAt}, 'YYYY-MM-DD')`);
      })(),
      // top sources (current window, completed)
      (() => {
        const f = [inArray(responses.formId, ids), eq(responses.status, "completed")];
        if (curFrom) f.push(gte(responses.submittedAt, curFrom));
        return db
          .select({ referer: sql<string | null>`${responses.metadata}->>'referer'`, n: sql<number>`cast(count(*) as int)` })
          .from(responses)
          .where(and(...f))
          .groupBy(sql`${responses.metadata}->>'referer'`);
      })(),
      // top forms (current window, completed vs total)
      (() => {
        const f = [inArray(responses.formId, ids)];
        if (curFrom) f.push(gte(responses.submittedAt, curFrom));
        return db
          .select({
            formId: responses.formId,
            completed: sql<number>`cast(count(*) filter (where ${responses.status} = 'completed') as int)`,
            total: sql<number>`cast(count(*) as int)`,
          })
          .from(responses)
          .where(and(...f))
          .groupBy(responses.formId);
      })(),
    ]);

  const curCompletion = curEvents.starts > 0 ? Math.round((curSub.submissions / curEvents.starts) * 100) : 0;
  const prevCompletion = prevEvents.starts > 0 ? Math.round((prevSub.submissions / prevEvents.starts) * 100) : 0;
  const metric = (value: number, prev: number): MetricWithDelta => ({
    value,
    deltaPct: win ? deltaPct(value, prev) : null,
  });

  // Merge the two daily series by date.
  const dates = new Set<string>([...viewSeries.map((s) => s.date), ...subSeries.map((s) => s.date)]);
  const viewByDate = new Map(viewSeries.map((s) => [s.date, s.n]));
  const subByDate = new Map(subSeries.map((s) => [s.date, s.n]));
  const timeSeries = [...dates]
    .sort()
    .map((date) => ({ date, views: viewByDate.get(date) ?? 0, submissions: subByDate.get(date) ?? 0 }));

  const sources = new Map<string, number>();
  for (const r of sourceRows) {
    const key = normalizeSource(r.referer);
    sources.set(key, (sources.get(key) ?? 0) + r.n);
  }
  const topSources = [...sources.entries()]
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const topForms = perForm
    .map((p) => ({
      id: p.formId,
      title: titleById.get(p.formId) ?? "Untitled form",
      responses: p.completed,
      completionRate: p.total > 0 ? Math.round((p.completed / p.total) * 100) : 0,
    }))
    .sort((a, b) => b.responses - a.responses)
    .slice(0, 10);

  return {
    period,
    totals: {
      views: metric(curEvents.views, prevEvents.views),
      starts: metric(curEvents.starts, prevEvents.starts),
      submissions: metric(curSub.submissions, prevSub.submissions),
      completionRate: metric(curCompletion, prevCompletion),
      avgDurationSeconds: Math.round(curSub.avg),
    },
    funnel: { views: curEvents.views, starts: curEvents.starts, submissions: curSub.submissions },
    devices: deviceRows.map((d) => ({ device: d.device, count: d.n })).sort((a, b) => b.count - a.count),
    timeSeries,
    topSources,
    topForms,
  };
}
```

- [ ] **Step 3: Typecheck + commit**

Run: `pnpm --filter @qub/api typecheck`
Expected: PASS (the controller call in Task 4 will be updated next; if typecheck flags the call arity here, proceed to Task 4 and re-run).

```bash
git add apps/api/src/services/results.service.ts
git commit -m "feat(api): windowed workspace insights (deltas, funnel, devices, sources, trend)"
```

---

### Task 4: Endpoint period validation + controller

**Files:** Modify `apps/api/src/controllers/workspace.controller.ts`, `apps/api/src/routes/workspaces.routes.ts`

- [ ] **Step 1: Controller passes the period**

In `workspace.controller.ts`, add `InsightsPeriod` to a `@qub/shared` import (create one if absent: `import type { InsightsPeriod } from "@qub/shared";`). Update the handler:

```ts
export async function insights(req: Request, res: Response) {
  res.json(await getWorkspaceInsights(wid(req), req.query.period as InsightsPeriod));
}
```

- [ ] **Step 2: Validate the query param**

In `workspaces.routes.ts`, add `z` import if not present (it is). Change the insights route to validate + default the period:

```ts
workspacesRouter.get(
  "/:workspaceId/insights",
  validate({ query: z.object({ period: z.enum(["7d", "30d", "90d", "all"]).default("30d") }) }),
  asyncHandler(ws.insights),
);
```

> Confirm `validate` writes the parsed value back to `req.query` (so the default applies). If `validate` only validates without mutating `req.query`, instead read with a fallback in the controller: `(req.query.period as InsightsPeriod) ?? "30d"` and keep the enum validation for rejecting bad values. Check `apps/api/src/http/validate.ts` and pick the matching approach.

- [ ] **Step 3: Typecheck + commit**

Run: `pnpm --filter @qub/api typecheck`
Expected: PASS.

```bash
git add apps/api/src/controllers/workspace.controller.ts apps/api/src/routes/workspaces.routes.ts
git commit -m "feat(api): insights endpoint period query param"
```

---

### Task 5: Web api + hook take period

**Files:** Modify `apps/web/src/features/insights/api.ts`, `apps/web/src/features/insights/hooks.ts`

- [ ] **Step 1: api.ts**

```ts
import type { InsightsPeriod, WorkspaceInsightsDto } from "@qub/shared";
import { api } from "@/lib/api";

export const insightsApi = {
  workspace: (workspaceId: string, period: InsightsPeriod) =>
    api.get<WorkspaceInsightsDto>(`/workspaces/${workspaceId}/insights?period=${period}`),
};
```

- [ ] **Step 2: hooks.ts**

```ts
import { useQuery } from "@tanstack/react-query";
import { qk, type InsightsPeriod } from "@qub/shared";
import { insightsApi } from "./api";

export function useWorkspaceInsights(workspaceId: string, period: InsightsPeriod) {
  return useQuery({
    queryKey: [...qk.workspaceInsights(workspaceId), period],
    queryFn: () => insightsApi.workspace(workspaceId, period),
    enabled: !!workspaceId,
  });
}
```

- [ ] **Step 3: Typecheck** (web page updated next task)

Run: `pnpm --filter @qub/web typecheck`
Expected: may FAIL only in the insights route (old call sig / old fields) — fixed in Task 6. If it fails elsewhere, address before proceeding.

---

### Task 6: Redesigned Insights page

**Files:** Modify `apps/web/src/routes/_app.workspaces.$wsSlug.insights.tsx`

- [ ] **Step 1: Replace the page**

Replace the file contents with the redesigned page (period control + all blocks). Uses recharts `AreaChart` + `PieChart`.

```tsx
import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Area, AreaChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Eye, Play, CheckCircle2, Percent, Clock, ArrowUp, ArrowDown } from "lucide-react";
import type { InsightsPeriod, MetricWithDelta } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { useWorkspaceInsights } from "@/features/insights/hooks";
import { Spinner } from "@/components/ui/spinner";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/insights")({
  component: InsightsPage,
});

const PERIODS: { value: InsightsPeriod; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All time" },
];
const DEVICE_COLORS = ["#6246ea", "#8b73f0", "#cdbef9", "#e5dffb"];

function formatDuration(seconds: number): string {
  if (!seconds) return "0s";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function InsightsPage() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();
  const wsId = session?.workspaces.find((w) => w.slug === wsSlug)?.id ?? "";
  const [period, setPeriod] = React.useState<InsightsPeriod>("30d");
  const { data, isLoading } = useWorkspaceInsights(wsId, period);

  if (!session) return null;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Insights</h1>
        <div className="inline-flex rounded-xl border border-line bg-surface p-1">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              data-testid={`period-${p.value}`}
              onClick={() => setPeriod(p.value)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                period === p.value ? "bg-ink text-white" : "text-muted hover:text-ink"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading || !data ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard icon={<Eye className="h-4 w-4" />} label="Views" metric={data.totals.views} />
            <KpiCard icon={<Play className="h-4 w-4" />} label="Starts" metric={data.totals.starts} />
            <KpiCard icon={<CheckCircle2 className="h-4 w-4" />} label="Submissions" metric={data.totals.submissions} />
            <KpiCard icon={<Percent className="h-4 w-4" />} label="Completion" metric={data.totals.completionRate} suffix="%" />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Conversion funnel" className="lg:col-span-2">
              <Funnel funnel={data.funnel} />
              <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                <Clock className="h-3.5 w-3.5" /> Avg. completion time {formatDuration(data.totals.avgDurationSeconds)}
              </p>
            </Card>
            <Card title="By device">
              {data.devices.length === 0 ? (
                <Empty>No device data yet.</Empty>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={data.devices} dataKey="count" nameKey="device" innerRadius={45} outerRadius={70} paddingAngle={2}>
                      {data.devices.map((_, i) => <Cell key={i} fill={DEVICE_COLORS[i % DEVICE_COLORS.length]} />)}
                    </Pie>
                    <Legend />
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </Card>
          </div>

          <Card title="Views vs submissions over time">
            {data.timeSeries.length === 0 ? (
              <Empty>No activity in this period.</Empty>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={data.timeSeries} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                  <defs>
                    <linearGradient id="vw" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6246ea" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#6246ea" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="sb" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#16a34a" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#16a34a" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line, #e5e7eb)" />
                  <XAxis dataKey="date" fontSize={12} tickLine={false} />
                  <YAxis allowDecimals={false} fontSize={12} tickLine={false} />
                  <Tooltip />
                  <Legend />
                  <Area type="monotone" dataKey="views" stroke="#6246ea" strokeWidth={2} fill="url(#vw)" />
                  <Area type="monotone" dataKey="submissions" stroke="#16a34a" strokeWidth={2} fill="url(#sb)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Top forms">
              {data.topForms.length === 0 ? (
                <Empty>No forms yet.</Empty>
              ) : (
                <div className="space-y-3">
                  {data.topForms.map((f) => (
                    <div key={f.id}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                        <Link to="/form/$formId/results" params={{ formId: f.id }} search={{ view: "insights" }}
                          className="min-w-0 flex-1 truncate font-medium text-ink hover:text-brand hover:underline">
                          {f.title}
                        </Link>
                        <span className="text-muted">{f.responses} · {f.completionRate}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-canvas">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(f.completionRate, 2)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <Card title="Top sources">
              {data.topSources.length === 0 ? (
                <Empty>No traffic sources yet.</Empty>
              ) : (
                <div className="divide-y divide-line">
                  {data.topSources.map((s) => (
                    <div key={s.source} className="flex items-center justify-between py-2 text-sm">
                      <span className="truncate text-ink">{s.source}</span>
                      <span className="text-muted">{s.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

function KpiCard({ icon, label, metric, suffix = "" }: { icon: React.ReactNode; label: string; metric: MetricWithDelta; suffix?: string }) {
  const up = metric.deltaPct != null && metric.deltaPct >= 0;
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted">{icon}{label}</div>
      <div className="mt-2 text-3xl font-bold tracking-tight text-ink">{metric.value}{suffix}</div>
      {metric.deltaPct != null ? (
        <div className={`mt-1 flex items-center gap-0.5 text-xs font-medium ${up ? "text-green-600" : "text-red-600"}`}>
          {up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
          {Math.abs(metric.deltaPct)}% vs prev
        </div>
      ) : (
        <div className="mt-1 text-xs text-muted">&nbsp;</div>
      )}
    </div>
  );
}

function Funnel({ funnel }: { funnel: { views: number; starts: number; submissions: number } }) {
  const max = Math.max(funnel.views, 1);
  const rows = [
    { label: "Views", value: funnel.views, sub: null as string | null, color: "bg-brand" },
    { label: "Starts", value: funnel.starts, sub: funnel.views > 0 ? `${Math.round((funnel.starts / funnel.views) * 100)}% of views` : null, color: "bg-brand-400" },
    { label: "Submissions", value: funnel.submissions, sub: funnel.starts > 0 ? `${Math.round((funnel.submissions / funnel.starts) * 100)}% of starts` : null, color: "bg-brand-200" },
  ];
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-ink">{r.label}{r.sub ? <span className="ml-2 text-muted">{r.sub}</span> : null}</span>
            <span className="text-muted">{r.value}</span>
          </div>
          <div className="h-5 overflow-hidden rounded-md bg-canvas">
            <div className={`h-full rounded-md ${r.color}`} style={{ width: `${Math.max((r.value / max) * 100, 2)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-card border border-line bg-surface p-5 ${className}`}>
      <h2 className="mb-4 text-sm font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-center text-sm text-muted">{children}</p>;
}
```

> If `bg-brand-400` / `bg-brand-200` aren't defined in the Tailwind theme, substitute existing brand shades (check `tailwind`/theme tokens used elsewhere, e.g. `bg-brand-100`); the funnel just needs three decreasing shades.

- [ ] **Step 2: Typecheck + commit**

Run: `pnpm --filter @qub/web typecheck`
Expected: PASS.

```bash
git add "apps/web/src/routes/_app.workspaces.\$wsSlug.insights.tsx" apps/web/src/features/insights/api.ts apps/web/src/features/insights/hooks.ts
git commit -m "feat(web): redesigned Insights with funnel, devices, trend, sources, deltas"
```

---

### Task 7: Playwright + sweep

**Files:** Modify `apps/web/insights-integrations-test.mjs`

- [ ] **Step 1: Extend the insights assertions**

In `insights-integrations-test.mjs`, after navigating to Insights and waiting for the heading, replace/extend the insights checks with:

```js
  // Stat cards + new blocks render (wait for the data to paint).
  await page.getByText("Submissions", { exact: true }).first().waitFor({ state: "visible", timeout: 8000 });
  check("insights kpi cards", true);
  check("funnel block", (await page.getByText(/conversion funnel/i).count()) > 0);
  check("device block", (await page.getByText(/by device/i).count()) > 0);
  check("trend block", (await page.getByText(/views vs submissions/i).count()) > 0);
  check("top sources block", (await page.getByText(/top sources/i).count()) > 0);

  // Period control switches without error.
  await page.locator('[data-testid="period-7d"]').click();
  await page.waitForTimeout(600);
  check("period switch", (await page.locator('[data-testid="period-7d"]').count()) > 0 && errors.length === 0);
```

- [ ] **Step 2: Run it (dev servers up)**

Run: `node apps/web/insights-integrations-test.mjs`
Expected: `=== N/N passed ===`, exit 0. Adjust selectors if a label differs.

- [ ] **Step 3: Full sweep**

Run: `pnpm -r typecheck && pnpm --filter @qub/web build && pnpm --filter @qub/api test`
Expected: all PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/insights-integrations-test.mjs
git commit -m "test(web): assert enhanced Insights blocks + period control"
```

---

## Self-Review

**Spec coverage:**
- `InsightsPeriod` + `MetricWithDelta` + expanded DTO → Task 1 ✓
- Period windows / deltas / source normalization (pure, tested) → Task 2 ✓
- Windowed aggregation: KPIs+deltas, funnel, devices, two-series trend, top sources, top forms → Task 3 ✓
- Endpoint `?period=` zod-validated default 30d → Task 4 ✓
- Web api/hook take period (queryKey includes period) → Task 5 ✓
- Redesigned page: period control, KPI delta chips, funnel, device donut, gradient area trend, top-forms bars, top sources → Task 6 ✓
- Unit tests + Playwright blocks/period → Tasks 2, 7 ✓

**Placeholder scan:** none. Two NOTE callouts (Task 4 `validate` mutation behavior; Task 6 brand-shade availability) are explicit verify-and-pick instructions with concrete fallbacks, not vague TODOs.

**Type consistency:** `MetricWithDelta { value, deltaPct }` produced in Task 3 (`metric()`), consumed in Task 6 (`KpiCard`). `WorkspaceInsightsDto` fields (`funnel`, `devices`, `timeSeries{date,views,submissions}`, `topSources{source,count}`, `topForms{id,title,responses,completionRate}`) match between Task 3 producer and Task 6 consumer. `InsightsPeriod` enum identical across DTO (Task 1), endpoint zod (Task 4), api/hook (Task 5), page control (Task 6). Helper names (`insightsWindow`/`deltaPct`/`normalizeSource`) consistent Tasks 2-3. `data-testid="period-7d"` matches between Task 6 and Task 7.
```
