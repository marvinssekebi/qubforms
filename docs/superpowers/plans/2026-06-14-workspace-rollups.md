# Workspace Rollups (Insights + Integrations) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add two read-only, workspace-scoped rollup pages — Workspace Insights (cross-form activity) and Integrations (all webhooks + API keys) — each backed by one aggregation endpoint, plus sidebar entries (Integrations admin-only).

**Architecture:** Each feature = aggregation service fn → `GET` endpoint → TanStack Query hook → workspace-scoped route + sidebar item. No schema changes; reuses `formViewEvents`, `responses`, `webhooks`, `webhookDeliveries`, `apiKeys`. Trashed forms excluded via `isNull(forms.deletedAt)`.

**Tech Stack:** Express 5 + Drizzle (api), React 19 + TanStack Router/Query + recharts (web). Verification: `pnpm --filter @qub/api typecheck` + `pnpm --filter @qub/web typecheck` per task; live-stack Playwright at the end (no DB unit harness).

**Conventions:**
- Workspace routes auth via router-level `requireWorkspace`; admin gating via `requireRole("admin")`.
- Web `<Link to>` must be literal; pass dynamic segments via `params`.
- `PublicWorkspace` (session.workspaces[]) carries `{ id, name, slug, role }` — use it for the admin-only nav filter.
- Commit after each task.

---

## File Structure

**Modify (shared):** `dto.ts` (3 DTOs), `query-keys.ts` (2 keys).
**Modify (api):** `services/results.service.ts` (insights fn), `controllers/workspace.controller.ts` (2 handlers), `routes/workspaces.routes.ts` (2 routes).
**Create (api):** `services/integrations/rollup.service.ts` (integrations fn).
**Modify (web):** `components/app/sidebar-nav-items.ts` (2 items + adminOnly), `components/app/SidebarNav.tsx` (role filter), `components/app/WorkspaceShell.tsx` (pass role).
**Create (web):** `features/insights/api.ts`, `features/insights/hooks.ts`, `routes/_app.workspaces.$wsSlug.insights.tsx`, `features/integrations/api.ts`, `features/integrations/hooks.ts`, `routes/_app.workspaces.$wsSlug.integrations.tsx`, `insights-integrations-test.mjs`.

---

### Task 1: Shared DTOs + query keys

**Files:** Modify `packages/shared/src/dto.ts`, `packages/shared/src/query-keys.ts`

- [ ] **Step 1: Add DTOs**

In `packages/shared/src/dto.ts`, after `TrashedFormDto`, add (note `ApiKeyDto` is already defined later in the file — reference it):

```ts
export interface WorkspaceInsightsDto {
  totals: {
    views: number;
    starts: number;
    submissions: number;
    completionRate: number;
    avgDurationSeconds: number;
  };
  timeSeries: { date: string; submissions: number }[];
  topForms: { id: string; title: string; responses: number; completionRate: number }[];
}

export interface WorkspaceWebhookDto {
  id: string;
  formId: string;
  formTitle: string;
  url: string;
  enabled: boolean;
  failedCount: number;
}

export interface WorkspaceIntegrationsDto {
  webhooks: WorkspaceWebhookDto[];
  apiKeys: ApiKeyDto[];
}
```

> If `ApiKeyDto` is declared *below* this insertion point, TypeScript interfaces hoist within a module, so referencing it is fine regardless of order.

- [ ] **Step 2: Add query keys**

In `packages/shared/src/query-keys.ts`, after the `trash` key:

```ts
  workspaceInsights: (wsId: string) => ["workspaces", wsId, "insights"] as const,
  workspaceIntegrations: (wsId: string) => ["workspaces", wsId, "integrations"] as const,
```

- [ ] **Step 3: Typecheck + commit**

Run: `pnpm --filter @qub/shared typecheck`
Expected: PASS.

```bash
git add packages/shared/src/dto.ts packages/shared/src/query-keys.ts
git commit -m "feat(shared): workspace rollup DTOs + query keys"
```

---

### Task 2: Insights aggregation service

**Files:** Modify `apps/api/src/services/results.service.ts`

- [ ] **Step 1: Add the service function**

Add `WorkspaceInsightsDto` to the `@qub/shared` import block. Ensure `forms` is imported from the schema (add to the existing `db/schema/index` import). Then add at the end of the Insights section (after `getInsights`):

```ts
export async function getWorkspaceInsights(workspaceId: string): Promise<WorkspaceInsightsDto> {
  // Non-trashed forms in this workspace.
  const formRows = await db
    .select({ id: forms.id, title: forms.title })
    .from(forms)
    .where(and(eq(forms.workspaceId, workspaceId), isNull(forms.deletedAt)));
  const ids = formRows.map((f) => f.id);
  const titleById = new Map(formRows.map((f) => [f.id, f.title]));

  if (ids.length === 0) {
    return {
      totals: { views: 0, starts: 0, submissions: 0, completionRate: 0, avgDurationSeconds: 0 },
      timeSeries: [],
      topForms: [],
    };
  }

  const [eventRows, [agg], series, perForm] = await Promise.all([
    db
      .select({ kind: formViewEvents.kind, n: sql<number>`cast(count(*) as int)` })
      .from(formViewEvents)
      .where(inArray(formViewEvents.formId, ids))
      .groupBy(formViewEvents.kind),
    db
      .select({
        completed: sql<number>`cast(count(*) filter (where ${responses.status} = 'completed') as int)`,
        avg: sql<number>`coalesce(avg(${responses.durationSeconds}) filter (where ${responses.status} = 'completed'), 0)`,
      })
      .from(responses)
      .where(inArray(responses.formId, ids)),
    db
      .select({
        date: sql<string>`to_char(${responses.submittedAt}, 'YYYY-MM-DD')`,
        n: sql<number>`cast(count(*) as int)`,
      })
      .from(responses)
      .where(and(inArray(responses.formId, ids), eq(responses.status, "completed")))
      .groupBy(sql`to_char(${responses.submittedAt}, 'YYYY-MM-DD')`)
      .orderBy(sql`to_char(${responses.submittedAt}, 'YYYY-MM-DD')`),
    db
      .select({
        formId: responses.formId,
        completed: sql<number>`cast(count(*) filter (where ${responses.status} = 'completed') as int)`,
        total: sql<number>`cast(count(*) as int)`,
      })
      .from(responses)
      .where(inArray(responses.formId, ids))
      .groupBy(responses.formId),
  ]);

  const events = new Map(eventRows.map((e) => [e.kind, e.n]));
  const views = events.get("view") ?? 0;
  const starts = events.get("start") ?? 0;
  const submissions = agg?.completed ?? 0;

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
    totals: {
      views,
      starts,
      submissions,
      completionRate: starts > 0 ? Math.round((submissions / starts) * 100) : 0,
      avgDurationSeconds: Math.round(Number(agg?.avg ?? 0)),
    },
    timeSeries: series.map((s) => ({ date: s.date, submissions: s.n })),
    topForms,
  };
}
```

(`and`, `eq`, `inArray`, `isNull`, `sql` — confirm all are in the top drizzle import; add any missing.)

- [ ] **Step 2: Typecheck + commit**

Run: `pnpm --filter @qub/api typecheck`
Expected: PASS.

```bash
git add apps/api/src/services/results.service.ts
git commit -m "feat(api): workspace insights aggregation"
```

---

### Task 3: Integrations rollup service

**Files:** Create `apps/api/src/services/integrations/rollup.service.ts`

- [ ] **Step 1: Write the service**

```ts
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { WorkspaceIntegrationsDto, WorkspaceWebhookDto } from "@qub/shared";
import { db } from "../../db/client";
import { forms, webhooks, webhookDeliveries } from "../../db/schema/index";
import { listApiKeys } from "../apikey.service";

/** Workspace-wide, read-only view of webhooks (with failure counts) + API keys. */
export async function getWorkspaceIntegrations(
  workspaceId: string,
): Promise<WorkspaceIntegrationsDto> {
  const hookRows = await db
    .select({
      id: webhooks.id,
      formId: webhooks.formId,
      formTitle: forms.title,
      url: webhooks.url,
      enabled: webhooks.enabled,
    })
    .from(webhooks)
    .innerJoin(forms, eq(forms.id, webhooks.formId))
    .where(and(eq(forms.workspaceId, workspaceId), isNull(forms.deletedAt)));

  const ids = hookRows.map((h) => h.id);
  const failed = new Map<string, number>();
  if (ids.length > 0) {
    const rows = await db
      .select({ webhookId: webhookDeliveries.webhookId, n: sql<number>`cast(count(*) as int)` })
      .from(webhookDeliveries)
      .where(and(inArray(webhookDeliveries.webhookId, ids), eq(webhookDeliveries.status, "failed")))
      .groupBy(webhookDeliveries.webhookId);
    for (const r of rows) failed.set(r.webhookId, r.n);
  }

  const webhookDtos: WorkspaceWebhookDto[] = hookRows.map((h) => ({
    id: h.id,
    formId: h.formId,
    formTitle: h.formTitle,
    url: h.url,
    enabled: h.enabled,
    failedCount: failed.get(h.id) ?? 0,
  }));

  const apiKeys = await listApiKeys(workspaceId);
  return { webhooks: webhookDtos, apiKeys };
}
```

- [ ] **Step 2: Typecheck + commit**

Run: `pnpm --filter @qub/api typecheck`
Expected: PASS.

```bash
git add apps/api/src/services/integrations/rollup.service.ts
git commit -m "feat(api): workspace integrations rollup service"
```

---

### Task 4: Controllers + routes

**Files:** Modify `apps/api/src/controllers/workspace.controller.ts`, `apps/api/src/routes/workspaces.routes.ts`

- [ ] **Step 1: Controller handlers**

In `workspace.controller.ts`, add imports and handlers. Add near the top imports:

```ts
import { getWorkspaceInsights } from "../services/results.service";
import { getWorkspaceIntegrations } from "../services/integrations/rollup.service";
```

Add handlers:

```ts
export async function insights(req: Request, res: Response) {
  res.json(await getWorkspaceInsights(wid(req)));
}
export async function integrations(req: Request, res: Response) {
  res.json(await getWorkspaceIntegrations(wid(req)));
}
```

- [ ] **Step 2: Routes**

In `workspaces.routes.ts`, after the trash routes:

```ts
workspacesRouter.get("/:workspaceId/insights", asyncHandler(ws.insights));
workspacesRouter.get(
  "/:workspaceId/integrations",
  requireRole("admin"),
  asyncHandler(ws.integrations),
);
```

- [ ] **Step 3: Typecheck + commit**

Run: `pnpm --filter @qub/api typecheck`
Expected: PASS.

```bash
git add apps/api/src/controllers/workspace.controller.ts apps/api/src/routes/workspaces.routes.ts
git commit -m "feat(api): workspace insights + integrations endpoints"
```

---

### Task 5: Sidebar — role-aware nav with two new items

**Files:** Modify `apps/web/src/components/app/sidebar-nav-items.ts`, `SidebarNav.tsx`, `WorkspaceShell.tsx`

- [ ] **Step 1: Nav config — add items + adminOnly flag + icons**

In `sidebar-nav-items.ts`: add `BarChart3` and `Plug` to the lucide import; add `adminOnly?: boolean` to `NavItem`; extend the `to` union with `"/workspaces/$wsSlug/insights"` and `"/workspaces/$wsSlug/integrations"`; set the array order:

```ts
export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  { label: "Forms", to: "/workspaces/$wsSlug", icon: LayoutGrid, exact: true },
  { label: "Insights", to: "/workspaces/$wsSlug/insights", icon: BarChart3 },
  { label: "Templates", to: "/workspaces/$wsSlug/templates", icon: FileText },
  { label: "Themes", to: "/workspaces/$wsSlug/themes", icon: Palette },
  { label: "Members", to: "/workspaces/$wsSlug/members", icon: Users },
  { label: "Integrations", to: "/workspaces/$wsSlug/integrations", icon: Plug, adminOnly: true },
  { label: "Trash", to: "/workspaces/$wsSlug/trash", icon: Trash2 },
];
```

- [ ] **Step 2: SidebarNav — filter adminOnly by role**

In `SidebarNav.tsx`, add a `role` prop and filter:

```tsx
import { Link } from "@tanstack/react-router";
import { ROLE_RANK, type MemberRole } from "@qub/shared";
import { SIDEBAR_NAV_ITEMS } from "./sidebar-nav-items";

export function SidebarNav({
  wsSlug,
  role,
  onNavigate,
}: {
  wsSlug: string;
  role: MemberRole;
  onNavigate?: () => void;
}) {
  const items = SIDEBAR_NAV_ITEMS.filter(
    (item) => !item.adminOnly || ROLE_RANK[role] >= ROLE_RANK.admin,
  );
  return (
    <nav className="flex flex-col gap-1" aria-label="Workspace">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          params={{ wsSlug }}
          activeOptions={{ exact: item.exact ?? false }}
          onClick={onNavigate}
          data-testid={`nav-${item.label.toLowerCase()}`}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-brand-50 hover:text-ink"
          activeProps={{ className: "bg-brand-50 text-brand-700" }}
        >
          <item.icon className="h-4 w-4 shrink-0" />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
```

- [ ] **Step 3: WorkspaceShell — pass the role**

In `WorkspaceShell.tsx`, the component receives `session` + `wsSlug`. Compute the role and pass it to both `SidebarNav` usages (desktop + drawer):

```tsx
const role = session.workspaces.find((w) => w.slug === wsSlug)?.role ?? "member";
```

Then change both `<SidebarNav wsSlug={wsSlug} ... />` to `<SidebarNav wsSlug={wsSlug} role={role} ... />`.

- [ ] **Step 4: Typecheck + commit**

Run: `pnpm --filter @qub/web typecheck`
Expected: PASS (route literals resolve once Task 6/7 add the routes — if this fails on the two new `to` values, proceed to create the routes in Tasks 6-7 and re-run, same as the original sidebar build).

> NOTE: like the original sidebar work, the `to` union references routes that don't exist yet. Create the Insights route (Task 6) and Integrations route (Task 7) before this task's typecheck will pass. Sequence: do Steps 1-3 here, then Tasks 6-7, then run typecheck and commit Tasks 5-7 together.

```bash
git add apps/web/src/components/app/sidebar-nav-items.ts apps/web/src/components/app/SidebarNav.tsx apps/web/src/components/app/WorkspaceShell.tsx
git commit -m "feat(web): role-aware sidebar with Insights + Integrations"
```

---

### Task 6: Insights web module + route

**Files:** Create `apps/web/src/features/insights/api.ts`, `apps/web/src/features/insights/hooks.ts`, `apps/web/src/routes/_app.workspaces.$wsSlug.insights.tsx`

- [ ] **Step 1: api.ts**

```ts
import type { WorkspaceInsightsDto } from "@qub/shared";
import { api } from "@/lib/api";

export const insightsApi = {
  workspace: (workspaceId: string) =>
    api.get<WorkspaceInsightsDto>(`/workspaces/${workspaceId}/insights`),
};
```

- [ ] **Step 2: hooks.ts**

```ts
import { useQuery } from "@tanstack/react-query";
import { qk } from "@qub/shared";
import { insightsApi } from "./api";

export function useWorkspaceInsights(workspaceId: string) {
  return useQuery({
    queryKey: qk.workspaceInsights(workspaceId),
    queryFn: () => insightsApi.workspace(workspaceId),
    enabled: !!workspaceId,
  });
}
```

- [ ] **Step 3: Route**

Create `apps/web/src/routes/_app.workspaces.$wsSlug.insights.tsx` (mirrors per-form `InsightsView` stat-card + line-chart style):

```tsx
import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Eye, Play, CheckCircle2, Percent, Clock } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { useWorkspaceInsights } from "@/features/insights/hooks";
import { Spinner } from "@/components/ui/spinner";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/insights")({
  component: InsightsPage,
});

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
  const { data, isLoading } = useWorkspaceInsights(wsId);

  if (!session) return null;

  return (
    <>
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-ink">Insights</h1>
      {isLoading || !data ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <StatCard icon={<Eye className="h-4 w-4" />} label="Views" value={data.totals.views} />
            <StatCard icon={<Play className="h-4 w-4" />} label="Starts" value={data.totals.starts} />
            <StatCard icon={<CheckCircle2 className="h-4 w-4" />} label="Submissions" value={data.totals.submissions} />
            <StatCard icon={<Percent className="h-4 w-4" />} label="Completion" value={`${data.totals.completionRate}%`} />
            <StatCard icon={<Clock className="h-4 w-4" />} label="Avg. time" value={formatDuration(data.totals.avgDurationSeconds)} />
          </div>

          <Section title="Submissions over time">
            {data.timeSeries.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No submissions yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={data.timeSeries} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line, #e5e7eb)" />
                  <XAxis dataKey="date" fontSize={12} tickLine={false} />
                  <YAxis allowDecimals={false} fontSize={12} tickLine={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="submissions" stroke="#6246ea" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Section>

          <Section title="Top forms">
            {data.topForms.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No forms yet.</p>
            ) : (
              <div className="divide-y divide-line">
                {data.topForms.map((f) => (
                  <div key={f.id} className="flex items-center gap-3 py-2.5">
                    <Link
                      to="/form/$formId/results"
                      params={{ formId: f.id }}
                      search={{ view: "insights" }}
                      className="min-w-0 flex-1 truncate text-sm font-medium text-ink hover:text-brand hover:underline"
                    >
                      {f.title}
                    </Link>
                    <span className="text-sm text-muted">{f.responses} responses</span>
                    <span className="w-16 text-right text-sm text-muted">{f.completionRate}%</span>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </div>
      )}
    </>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted">{icon}{label}</div>
      <div className="mt-2 text-2xl font-bold tracking-tight text-ink">{value}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}
```

> The `/form/$formId/results` link uses `search={{ view: "insights" }}` to match the existing results route's search param (see `FormHeader`).

- [ ] **Step 4: Typecheck** (defer commit to Task 7 — see Task 5 note)

Run: `pnpm --filter @qub/web typecheck` (will still fail until the integrations route exists; proceed to Task 7).

---

### Task 7: Integrations web module + route

**Files:** Create `apps/web/src/features/integrations/api.ts`, `apps/web/src/features/integrations/hooks.ts`, `apps/web/src/routes/_app.workspaces.$wsSlug.integrations.tsx`

- [ ] **Step 1: api.ts**

```ts
import type { WorkspaceIntegrationsDto } from "@qub/shared";
import { api } from "@/lib/api";

export const integrationsApi = {
  workspace: (workspaceId: string) =>
    api.get<WorkspaceIntegrationsDto>(`/workspaces/${workspaceId}/integrations`),
};
```

- [ ] **Step 2: hooks.ts**

```ts
import { useQuery } from "@tanstack/react-query";
import { qk } from "@qub/shared";
import { integrationsApi } from "./api";

export function useWorkspaceIntegrations(workspaceId: string) {
  return useQuery({
    queryKey: qk.workspaceIntegrations(workspaceId),
    queryFn: () => integrationsApi.workspace(workspaceId),
    enabled: !!workspaceId,
  });
}
```

- [ ] **Step 3: Route**

Create `apps/web/src/routes/_app.workspaces.$wsSlug.integrations.tsx`:

```tsx
import { createFileRoute, Link } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthProvider";
import { useWorkspaceIntegrations } from "@/features/integrations/hooks";
import { Spinner } from "@/components/ui/spinner";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/integrations")({
  component: IntegrationsPage,
});

function IntegrationsPage() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();
  const wsId = session?.workspaces.find((w) => w.slug === wsSlug)?.id ?? "";
  const { data, isLoading } = useWorkspaceIntegrations(wsId);

  if (!session) return null;

  return (
    <>
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-ink">Integrations</h1>
      {isLoading || !data ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : (
        <div className="space-y-6">
          <Section title="Webhooks" description="Endpoints across all forms in this workspace.">
            {data.webhooks.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No webhooks yet.</p>
            ) : (
              <div className="divide-y divide-line">
                {data.webhooks.map((w) => (
                  <div key={w.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{w.formTitle}</p>
                      <p className="truncate text-xs text-muted">{w.url}</p>
                    </div>
                    {w.failedCount > 0 ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                        {w.failedCount} failed
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        {w.enabled ? "ok" : "disabled"}
                      </span>
                    )}
                    <Link
                      to="/form/$formId/connect"
                      params={{ formId: w.formId }}
                      className="text-sm font-medium text-brand hover:underline"
                    >
                      Manage
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section title="API keys" description="Workspace keys for the public API.">
            {data.apiKeys.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No API keys yet.</p>
            ) : (
              <div className="divide-y divide-line">
                {data.apiKeys.map((k) => (
                  <div key={k.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{k.name}</p>
                      <p className="truncate text-xs text-muted">
                        {k.hint}… · {k.lastUsedAt ? `last used ${new Date(k.lastUsedAt).toLocaleDateString()}` : "never used"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-3">
              <Link to="/settings/api" className="text-sm font-medium text-brand hover:underline">
                Manage API keys in Settings →
              </Link>
            </div>
          </Section>
        </div>
      )}
    </>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}
```

- [ ] **Step 4: Typecheck + commit Tasks 5-7**

Run: `pnpm --filter @qub/web typecheck`
Expected: PASS (both new routes now exist; sidebar `to` literals resolve).

```bash
git add apps/web/src/features/insights apps/web/src/features/integrations \
  "apps/web/src/routes/_app.workspaces.\$wsSlug.insights.tsx" \
  "apps/web/src/routes/_app.workspaces.\$wsSlug.integrations.tsx" \
  apps/web/src/routeTree.gen.ts \
  apps/web/src/components/app/sidebar-nav-items.ts apps/web/src/components/app/SidebarNav.tsx apps/web/src/components/app/WorkspaceShell.tsx
git commit -m "feat(web): Insights + Integrations rollup pages"
```

---

### Task 8: Playwright E2E + sweep

**Files:** Create `apps/web/insights-integrations-test.mjs`

- [ ] **Step 1: Write the script**

```js
import { chromium } from "playwright";

const BASE = "http://localhost:5173";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

try {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill("#email", "admin1@qubforms.test");
  await page.fill("#password", "QubForms123");
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/workspaces\//, { timeout: 10000 }).catch(() => {});
  check("login", /\/workspaces\//.test(page.url()), page.url());

  // Insights
  await page.locator('[data-testid="nav-insights"]').click();
  await page.waitForURL(/\/insights/, { timeout: 8000 });
  await page.getByRole("heading", { name: /insights/i }).first().waitFor({ state: "visible" });
  check("insights heading", true);
  check("insights stat cards", (await page.getByText(/submissions/i).count()) > 0);

  // Integrations (admin sees the nav item)
  const intNav = page.locator('[data-testid="nav-integrations"]');
  check("integrations nav visible (admin)", (await intNav.count()) > 0);
  await intNav.click();
  await page.waitForURL(/\/integrations/, { timeout: 8000 });
  await page.getByRole("heading", { name: /integrations/i }).first().waitFor({ state: "visible" });
  check("integrations sections", (await page.getByText(/webhooks/i).count()) > 0 && (await page.getByText(/api keys/i).count()) > 0);
} catch (e) {
  check("script completed", false, e.message);
  await page.screenshot({ path: "rollups-error.png" }).catch(() => {});
} finally {
  if (errors.length) { console.log("\n--- page errors ---"); errors.slice(0, 10).forEach((e) => console.log("  " + e)); }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n=== ${results.length - failed}/${results.length} passed ===`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
```

- [ ] **Step 2: Run it (dev servers up)**

Run: `node apps/web/insights-integrations-test.mjs`
Expected: `=== N/N passed ===`, exit 0. Adjust text selectors if a heading/label differs.

- [ ] **Step 3: Full sweep**

Run: `pnpm -r typecheck && pnpm --filter @qub/web build && pnpm --filter @qub/api test`
Expected: all PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/insights-integrations-test.mjs
git commit -m "test(web): Playwright E2E for workspace rollups"
```

---

## Self-Review

**Spec coverage:**
- `WorkspaceInsightsDto` / `WorkspaceIntegrationsDto` / `WorkspaceWebhookDto` + qk keys → Task 1 ✓
- Insights aggregation (totals, timeSeries, topForms, trashed excluded) → Task 2 ✓
- Integrations rollup (webhooks+failedCount, apiKeys, trashed excluded) → Task 3 ✓
- Endpoints: insights (member+), integrations (admin+) → Task 4 ✓
- Sidebar Insights (after Forms) + Integrations (admin-only, after Members) + role filtering → Task 5 ✓
- Insights page (cards + chart + top-forms) → Task 6 ✓
- Integrations page (webhooks + keys, read-only, links out) → Task 7 ✓
- Playwright + sweep → Task 8 ✓

**Placeholder scan:** none. The deferred-commit note (Tasks 5-7) mirrors the established sidebar build ordering (route literals need the route files to exist before typecheck passes).

**Type consistency:** `WorkspaceInsightsDto.totals` fields consumed in Task 6 match Task 2's producer; `WorkspaceWebhookDto` fields (`formTitle/url/enabled/failedCount`) match between Task 3 producer and Task 7 consumer; `ApiKeyDto` reused (has `name/hint/lastUsedAt`). Endpoint paths match between routes (Task 4) and api modules (Tasks 6-7): `/workspaces/:id/insights`, `/workspaces/:id/integrations`. `qk.workspaceInsights`/`workspaceIntegrations` defined Task 1, used Tasks 6-7. Sidebar `data-testid`s (`nav-insights`, `nav-integrations`) match Task 8 assertions.

**Access control:** integrations endpoint `requireRole("admin")` (Task 4) + admin-only nav item via `ROLE_RANK` filter (Task 5); both derive role from the same source. Insights is member+.
```
