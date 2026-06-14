# Workspace Rollups (Insights + Integrations) — Design

**Date:** 2026-06-14
**Status:** Approved (design); ready for implementation planning
**Scope:** Spec B of the deferred Tier-2 work — two read-only, workspace-scoped rollup pages: **Workspace Insights** and **Integrations**. Trash/Archive shipped as Spec A. No schema changes.

## Problem

Insights exist only per-form (`getInsights`, [results.service.ts:40](apps/api/src/services/results.service.ts#L40)); there's no workspace-wide view of activity. Webhooks are managed per-form ([webhook.service.ts](apps/api/src/services/integrations/webhook.service.ts)) and API keys live under Settings — there's no single place to see all integrations across a workspace. This spec adds two sidebar pages that aggregate existing data; both are read-only and link out to the existing management surfaces.

## Decisions (from brainstorming)

1. **Insights page** = headline totals + submissions-over-time chart + top-forms table.
2. **Integrations page** = read-only overview of all webhooks + API keys, linking out to manage.
3. **Integrations is gated admin+** (`requireRole("admin")`) because it surfaces API-key hints; the nav item only shows for admins.
4. **Sidebar order:** Forms · Insights · Templates · Themes · Members · Integrations · Trash.
5. **No schema changes**; both reuse existing tables. Trashed forms are excluded from both rollups.

## Architecture

Each feature is one aggregation service function → one `GET` endpoint → one TanStack Query hook → one workspace-scoped route, plus a sidebar nav item. Both follow the Tier-1 nested-layout route pattern and resolve the workspace from `$wsSlug`.

### Feature 1 — Workspace Insights

**Shared DTO** (`packages/shared/src/dto.ts`):

```ts
export interface WorkspaceInsightsDto {
  totals: {
    views: number;
    starts: number;
    submissions: number;
    completionRate: number;       // submissions / starts, %
    avgDurationSeconds: number;
  };
  timeSeries: { date: string; submissions: number }[];
  topForms: { id: string; title: string; responses: number; completionRate: number }[];
}
```

**Service** `getWorkspaceInsights(workspaceId)` in `results.service.ts`:
- Resolve the workspace's non-trashed form ids (`forms` where `workspaceId` + `isNull(deletedAt)`).
- Totals: `formViewEvents` grouped by `kind` (views/starts) across those form ids; completed `responses` count + `avg(durationSeconds)`.
- `timeSeries`: completed responses grouped by `to_char(submittedAt,'YYYY-MM-DD')` across those forms (same SQL shape as the per-form version).
- `topForms`: completed-vs-total per form (reuse the `responseStats` grouping approach), joined to `forms.title`, ordered by completed desc, limit 10.
- Empty workspace → all zeros, empty arrays.

**Endpoint:** `GET /api/workspaces/:id/insights` — member+ (router-level `requireWorkspace`). Controller `getWorkspaceInsights` in `workspace.controller.ts` (delegates to the service with `req.workspace!.id`).

**Web:** `apps/web/src/routes/_app.workspaces.$wsSlug.insights.tsx`
- Headline stat cards (views, starts, submissions, completion %, avg duration), a submissions line chart (recharts, mirroring `features/results/InsightsView.tsx`), and a top-forms table with rows linking to `/form/$formId/results`.
- Hook `useWorkspaceInsights(workspaceId)`; `qk.workspaceInsights(wsId)`.
- API method `workspaceInsights` in a workspace-scoped api module (new `features/workspace/api.ts` + `hooks.ts`, or extend `features/settings`). **Decision:** new `features/insights/` web module to keep it self-contained.

### Feature 2 — Integrations rollup

**Shared DTO** (`packages/shared/src/dto.ts`), reusing existing `ApiKeyDto`:

```ts
export interface WorkspaceWebhookDto {
  id: string;
  formId: string;
  formTitle: string;
  url: string;
  enabled: boolean;
  failedCount: number; // failed deliveries in the recent window
}
export interface WorkspaceIntegrationsDto {
  webhooks: WorkspaceWebhookDto[];
  apiKeys: ApiKeyDto[];
}
```

**Service** `getWorkspaceIntegrations(workspaceId)` — new `services/integrations/rollup.service.ts` (keeps webhook.service focused):
- Join `webhooks → forms` where `forms.workspaceId = ws` and `isNull(forms.deletedAt)`, selecting `formTitle`.
- `failedCount`: per webhook, count `webhookDeliveries` with `status = 'failed'` (single grouped query keyed by `webhookId`).
- `apiKeys`: reuse `apikey.service` listing for the workspace (returns `ApiKeyDto` with `hint`, never the raw key).

**Endpoint:** `GET /api/workspaces/:id/integrations` — `requireRole("admin")`. Controller `getWorkspaceIntegrations` in `workspace.controller.ts`.

**Web:** `apps/web/src/routes/_app.workspaces.$wsSlug.integrations.tsx`
- Webhooks table: form title, endpoint (truncated), enabled badge, health badge (`failedCount > 0` → amber "N failed", else green "ok"); each row links to `/form/$formId/connect`.
- API-keys list: `hint` + `lastUsedAt`, with a "Manage in Settings" link to `/settings/api`.
- Read-only — no mutations on this page.
- Hook `useWorkspaceIntegrations(workspaceId)`; `qk.workspaceIntegrations(wsId)`. New `features/integrations/` web module (api + hooks).

### Sidebar

In `sidebar-nav-items.ts`, add to the `NavItem.to` union and the array, in order:
`Forms · Insights · Templates · Themes · Members · Integrations · Trash`.

**Admin-only nav item:** the Integrations item must only render for admins. The current `SIDEBAR_NAV_ITEMS` is a flat array consumed by `SidebarNav`. Add an optional `adminOnly?: boolean` to `NavItem`; `SidebarNav` receives the caller's role for the active workspace and filters out `adminOnly` items when the role is below admin. The role comes from `session.workspaces.find(w => w.slug === wsSlug)` (the session workspace summary carries `role`). Confirm the summary exposes `role`; if not, `WorkspaceShell` already resolves the workspace — thread the role down to `SidebarNav`.

## Shared query keys

```ts
workspaceInsights: (wsId: string) => ["workspaces", wsId, "insights"] as const,
workspaceIntegrations: (wsId: string) => ["workspaces", wsId, "integrations"] as const,
```

## Error / edge handling

- Empty workspace → zeroed Insights; empty Integrations sections with friendly empty states.
- Non-admin navigating directly to `/integrations` → API returns 403 → standard error page; the nav item is hidden for them anyway.
- Trashed forms excluded from both rollups (their webhooks/insights don't appear).
- `completionRate` guards divide-by-zero (0 when starts/total is 0), matching the per-form code.

## Testing

**API:** aggregation needs the DB (no unit harness, same as Spec A/results). Extract any pure transform (e.g., a `topFormsRank`/rate helper) only if it earns a unit test; otherwise rely on the live-stack Playwright run.

**Playwright** (`apps/web/insights-integrations-test.mjs`, mirroring `sidebar-nav-test.mjs`):
1. Log in (seeded admin) → land on workspace.
2. Click **Insights** → URL `/insights`, heading visible, the headline stat cards render, and either the chart or top-forms table is present.
3. Click **Integrations** → URL `/integrations`, heading visible, webhooks section and API-keys section render.
4. (Role) The admin sees the Integrations nav item. (A non-admin check is optional — seeded data permitting.)

## Build sequence (high level)

1. Shared DTOs + qk keys.
2. Insights service fn + endpoint + controller.
3. Insights web module + route + sidebar item.
4. Integrations rollup service + endpoint (admin) + controller.
5. Integrations web module + route + admin-only sidebar item (role filtering in `SidebarNav`).
6. Playwright + `pnpm -r typecheck` + web build sweep.

## Out of scope

Mutations on the rollup pages (manage stays per-form / in Settings). Date-range filtering on Insights (all-time only for now). Per-form drill-down beyond the existing links.
```
