# Workspace Sidebar Shell — Design

**Date:** 2026-06-14
**Status:** Approved (design); ready for implementation planning
**Scope:** Tier 1 only (sidebar shell + re-homing existing pages). Workspace Insights, Integrations rollup, and Trash/Archive are explicitly out of scope and will be separate spec → plan cycles.

## Problem

The authenticated app uses a thin top-bar (`components/app/AppShell.tsx`): wordmark, a workspace switcher `<select>`, a settings gear, avatar, and logout. Workspace capabilities are scattered — Themes and Members management are buried under `/settings/*` behind a separate workspace `<select>`, and there is no persistent navigation between workspace sections. We want a persistent left sidebar that gives every workspace section a home.

## Goals

- A persistent left sidebar for the authenticated, workspace-scoped app.
- Give these sections a nav home: **Forms, Templates, Themes, Members, Settings**.
- Promote Themes and Members out of Settings into top-level workspace routes.
- Make the active workspace explicit in the URL so pages stop relying on an in-page `<select>`.
- Verify the result with Playwright.

## Non-goals (deferred to later specs)

- **Workspace Insights** — cross-form response/completion rollup (new aggregation API).
- **Integrations rollup** — workspace-level webhook/API-key view (new aggregation API).
- **Trash / Archive** — soft-delete with restore (requires a `deletedAt` schema migration).
- Folding account-level Settings (Account / API keys) into the sidebar. Settings stays at `/settings/*` with its existing sub-nav and is reached from the sidebar footer.

## Decisions (from brainstorming)

1. **Sections in scope:** Forms, Templates, Themes, Members, Settings.
2. **Sequencing:** Tier 1 first (this spec). Insights / Integrations / Trash are follow-ups.
3. **Sidebar behavior:** **Fixed sidebar on desktop, off-canvas hamburger drawer on mobile.** No desktop collapse/icon-rail in this iteration.
4. **Shell structure:** Workspace-scoped **nested layout route** (TanStack file-based). The sidebar renders once in the layout and persists across section navigation.
5. **Settings:** Remains account-scoped at `/settings/*` using the existing `AppShell` + settings sub-nav; linked from the sidebar footer. The Workspace settings page keeps General (rename) + Email digests; its Members/invite panels move to the new Members page.

## Architecture

### Routing (TanStack file-based)

Convert the current leaf `_app.workspaces.$wsSlug.tsx` (the dashboard) into a **layout route** that renders the sidebar + `<Outlet/>`, with the dashboard body moving to an `index` child:

```
_app.workspaces.$wsSlug.tsx           → WorkspaceShell layout (sidebar + <Outlet/>)
_app.workspaces.$wsSlug.index.tsx     → Forms dashboard (current dashboard body, moved)
_app.workspaces.$wsSlug.templates.tsx → in-app Templates browser
_app.workspaces.$wsSlug.themes.tsx    → Themes (body moved from settings.themes; <select> removed)
_app.workspaces.$wsSlug.members.tsx   → Members + invites (extracted from settings.workspace)
```

Each child resolves the active workspace from `$wsSlug` (via `session.workspaces.find(w => w.slug === wsSlug)`) instead of a local `<select>`, mirroring the pattern already in the dashboard. The layout owns the not-found/fallback redirect when `wsSlug` doesn't match a workspace (currently done inline in the dashboard).

### Components

- **`components/app/WorkspaceShell.tsx`** — the new chrome. Fixed sidebar on desktop (`md+`), off-canvas drawer on mobile. Contains: workspace switcher (top), `SidebarNav` (middle), footer (Settings link, user identity, logout). Renders `{children}`/`<Outlet/>` in the main content area. Reuses existing brand (`Wordmark`), `Button`/`buttonVariants`, and `useAuth().logout`.
- **`components/app/SidebarNav.tsx`** — the nav-item list, driven by a config array of `{ to, label, icon }`. Active state via TanStack `Link` `activeProps` / `activeOptions`. Built from native elements per the no-Radix/shadcn constraint.
- **Mobile drawer** — a ☰ toggle in a slim mobile top bar opens an off-canvas overlay (the same `SidebarNav`). Closes on: route change, backdrop click, and `Esc`. Body scroll locked while open. May live inside `WorkspaceShell` rather than a separate file if small.
- **Nav config** — single source of truth array consumed by both desktop sidebar and mobile drawer, so they never drift.

### What moves vs. what is new

- **Moved:** Forms dashboard body → `.index.tsx`; Themes page body → `.themes.tsx` (drop workspace `<select>`); Templates → in-app variant reusing `TemplatesGallery`; Members + invite panels → `.members.tsx` (extracted from `settings.workspace`).
- **New:** `WorkspaceShell`, `SidebarNav`, the mobile drawer, the nav config array.
- **Left in Settings:** `settings.workspace` keeps General (rename) + Email digests. `settings.account` and `settings.api` unchanged.

### Data flow

No backend changes. Existing hooks (`useForms`, `useThemes`, `useWorkspaceDetail`, `useInviteMember`, `useRemoveMember`, `useUpdateMemberRole`, `useRevokeInvite`, etc.) are reused as-is, taking the workspace id resolved from the URL.

### Navigation redirect

The post-login / "open the app" entry should continue to land on `/workspaces/$wsSlug` (now the Forms index). The top-bar `AppShell` remains for `/settings/*` and any non-workspace authed page; the workspace pages use `WorkspaceShell`. Confirm nothing else imports `AppShell` expecting the old workspace dashboard chrome.

## Error / edge handling

- **Unknown `wsSlug`:** layout redirects to the first workspace, or to `/` if the user has none (preserves current dashboard behavior, lifted to the layout).
- **Role gating:** Members page must preserve existing permission rules — only owner can change roles; admin+ can invite/remove; non-admins see read-only. (Reuse the existing `ROLE_RANK` logic.)
- **Workspace switch:** switching workspace navigates to the same section in the new workspace where sensible, else falls back to the Forms index.
- **Empty states:** Forms (existing), Themes ("No custom themes yet"), Members (always ≥1 owner), Templates (gallery handles its own).

## Testing — Playwright

Extend the existing local E2E setup (seeded logins; SPA-login gotcha noted in the local-e2e memory). Add `data-testid`s to sidebar, nav items, and drawer toggle as needed.

1. Log in → land on `/workspaces/<slug>` → assert sidebar visible with all five nav items.
2. Click each nav item → assert the correct page mounts and URL is `/workspaces/<slug>/<section>` (index/templates/themes/members).
3. Active-state: the current section's nav item has active styling.
4. Mobile viewport → sidebar hidden, ☰ visible → open drawer → navigate → drawer closes.
5. Workspace switcher → switch → sidebar persists, content reflects the new workspace.
6. Members page → role/invite controls render according to the seeded user's role.

## Build sequence (high level)

1. `WorkspaceShell` + `SidebarNav` + nav config (desktop only first).
2. Convert `$wsSlug` route to layout; move dashboard body to `.index.tsx`.
3. Add `.themes`, `.members`, `.templates` child routes (move/extract bodies).
4. Slim `settings.workspace`; update footer Settings link.
5. Mobile drawer behavior.
6. Playwright coverage + `pnpm -r typecheck` / build green.

## Open questions

None blocking. (Settings-folding and the Tier 2/3 sections are intentionally deferred.)
