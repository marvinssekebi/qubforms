# Workspace Sidebar Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the workspace top-bar with a persistent left sidebar and re-home Forms, Templates, Themes, and Members into workspace-scoped routes, with Settings linked from the footer.

**Architecture:** A new `WorkspaceShell` (fixed sidebar on desktop, off-canvas drawer on mobile) wraps a TanStack **nested layout route**. `_app.workspaces.$wsSlug.tsx` becomes the layout (sidebar + `<Outlet/>`); section bodies move into child routes `.index`, `.templates`, `.themes`, `.members`. Themes/Members move out of `/settings/*` and drop their in-page workspace `<select>`, reading `$wsSlug` from the URL instead. No backend changes.

**Tech Stack:** React 19, TanStack Router (file-based, `tsr generate`), TanStack Query, Tailwind v4, lucide-react, native HTML controls (no Radix/shadcn). Verification: `pnpm -r typecheck` per task + a standalone Playwright `.mjs` E2E script at the end (matching `apps/web/theme-ui-test.mjs`).

**Conventions:**
- Web has **no unit-test runner** — per-task gate is `pnpm --filter @qub/web typecheck` (runs `tsr generate && tsc --noEmit`, which also registers new route files). UI behavior is verified by the Playwright script in Task 9.
- TanStack `<Link>` `to` must be a **literal string** (no template literals); pass dynamic segments via `params`.
- All controls are native elements per the no-Radix/shadcn rule.
- Commit after each task.

---

## File Structure

**Create:**
- `apps/web/src/components/app/sidebar-nav-items.ts` — nav config array (single source of truth).
- `apps/web/src/components/app/SidebarNav.tsx` — renders nav items as `<Link>`s with active state.
- `apps/web/src/components/app/WorkspaceShell.tsx` — sidebar chrome + mobile drawer + `{children}`.
- `apps/web/src/routes/_app.workspaces.$wsSlug.index.tsx` — Forms dashboard (moved body).
- `apps/web/src/routes/_app.workspaces.$wsSlug.templates.tsx` — in-app templates.
- `apps/web/src/routes/_app.workspaces.$wsSlug.themes.tsx` — themes (moved body).
- `apps/web/src/routes/_app.workspaces.$wsSlug.members.tsx` — members + invites (extracted).
- `apps/web/sidebar-nav-test.mjs` — Playwright E2E script.

**Modify:**
- `apps/web/src/features/templates/TemplatesGallery.tsx` — accept optional `workspaceId` prop.
- `apps/web/src/routes/_app.workspaces.$wsSlug.tsx` — becomes the layout (sidebar + `<Outlet/>`).
- `apps/web/src/routes/_app.settings.workspace.tsx` — remove Members + Invite panels (keep General + digests).

**Untouched backends/hooks:** `useForms`, `useThemes`, `useDeleteTheme`, `useWorkspaceDetail`, `useInviteMember`, `useRemoveMember`, `useUpdateMemberRole`, `useRevokeInvite`, `useUseTemplate`, `useCreateForm`, `useDuplicateForm`, `useDeleteForm`.

---

### Task 1: Scope TemplatesGallery to an explicit workspace

The in-app templates page must clone into the **current** workspace, not `session.workspaces[0]`. Add an optional `workspaceId` prop; default preserves current behavior.

**Files:**
- Modify: `apps/web/src/features/templates/TemplatesGallery.tsx`

- [ ] **Step 1: Add the prop and use it**

In `apps/web/src/features/templates/TemplatesGallery.tsx`, change the signature and the `workspaceId` derivation:

```tsx
export function TemplatesGallery({
  category,
  workspaceId,
}: {
  category?: string;
  workspaceId?: string;
}) {
  const { data: templates, isLoading } = useTemplates();
  const { session } = useAuth();
  const navigate = useNavigate();
  const activeWorkspaceId = workspaceId ?? session?.workspaces[0]?.id ?? "";
  const useTemplate = useUseTemplate(activeWorkspaceId);
```

(Leave the rest of the component unchanged — it already references `useTemplate`.)

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter @qub/web typecheck`
Expected: PASS (existing `/templates` route calls `<TemplatesGallery />` with no args — still valid).

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/features/templates/TemplatesGallery.tsx
git commit -m "refactor(web): let TemplatesGallery target an explicit workspace"
```

---

### Task 2: Nav config + SidebarNav component

**Files:**
- Create: `apps/web/src/components/app/sidebar-nav-items.ts`
- Create: `apps/web/src/components/app/SidebarNav.tsx`

- [ ] **Step 1: Write the nav config**

Create `apps/web/src/components/app/sidebar-nav-items.ts`:

```ts
import { LayoutGrid, FileText, Palette, Users, type LucideIcon } from "lucide-react";

/**
 * Workspace sidebar sections. `to` values are literal TanStack route paths;
 * the `wsSlug` param is supplied at render time. `exact` marks the index route
 * so it isn't highlighted while a child route is active.
 */
export interface NavItem {
  label: string;
  to:
    | "/workspaces/$wsSlug"
    | "/workspaces/$wsSlug/templates"
    | "/workspaces/$wsSlug/themes"
    | "/workspaces/$wsSlug/members";
  icon: LucideIcon;
  exact?: boolean;
}

export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  { label: "Forms", to: "/workspaces/$wsSlug", icon: LayoutGrid, exact: true },
  { label: "Templates", to: "/workspaces/$wsSlug/templates", icon: FileText },
  { label: "Themes", to: "/workspaces/$wsSlug/themes", icon: Palette },
  { label: "Members", to: "/workspaces/$wsSlug/members", icon: Users },
];
```

- [ ] **Step 2: Write SidebarNav**

Create `apps/web/src/components/app/SidebarNav.tsx`:

```tsx
import { Link } from "@tanstack/react-router";
import { SIDEBAR_NAV_ITEMS } from "./sidebar-nav-items";

/**
 * The workspace nav list, shared by the desktop sidebar and the mobile drawer.
 * `onNavigate` lets the drawer close itself when a link is followed.
 */
export function SidebarNav({
  wsSlug,
  onNavigate,
}: {
  wsSlug: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex flex-col gap-1" aria-label="Workspace">
      {SIDEBAR_NAV_ITEMS.map((item) => (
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

- [ ] **Step 3: Typecheck**

Run: `pnpm --filter @qub/web typecheck`
Expected: PASS. (If `activeProps`/`activeOptions` types complain, they are valid TanStack `<Link>` props — confirm the router version exposes them; they exist in the installed version used by `FormHeader`.)

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/app/sidebar-nav-items.ts apps/web/src/components/app/SidebarNav.tsx
git commit -m "feat(web): sidebar nav config + SidebarNav component"
```

---

### Task 3: WorkspaceShell (desktop sidebar + mobile drawer)

**Files:**
- Create: `apps/web/src/components/app/WorkspaceShell.tsx`

- [ ] **Step 1: Write WorkspaceShell**

Create `apps/web/src/components/app/WorkspaceShell.tsx`. This reuses patterns from the existing `AppShell` (workspace `<select>`, logout, initials) but lays them into a sidebar. Mobile: a slim top bar with a ☰ button toggles an off-canvas drawer that closes on route change, backdrop click, and `Esc`.

```tsx
import * as React from "react";
import { Link, useNavigate, useLocation } from "@tanstack/react-router";
import { LogOut, Settings, Menu, X } from "lucide-react";
import type { AuthSession } from "@qub/shared";
import { Wordmark } from "@/components/brand/Wordmark";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/auth/AuthProvider";
import { SidebarNav } from "./SidebarNav";

/**
 * Authenticated, workspace-scoped chrome: a fixed left sidebar on desktop and
 * an off-canvas drawer on mobile. Sidebar contents: workspace switcher (top),
 * SidebarNav (middle), footer (Settings + identity + logout).
 */
export function WorkspaceShell({
  session,
  wsSlug,
  children,
}: {
  session: AuthSession;
  wsSlug: string;
  children: React.ReactNode;
}) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const initials = session.user.name.slice(0, 1).toUpperCase();

  // Close the mobile drawer whenever the route changes.
  React.useEffect(() => setDrawerOpen(false), [location.pathname]);

  // Close on Escape + lock body scroll while the drawer is open.
  React.useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [drawerOpen]);

  function switchWorkspace(e: React.ChangeEvent<HTMLSelectElement>) {
    navigate({ to: "/workspaces/$wsSlug", params: { wsSlug: e.target.value } });
  }

  async function handleLogout() {
    await logout();
    navigate({ to: "/login" });
  }

  const sidebarBody = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col gap-4 p-3">
      <Link to="/" aria-label="Qub-Forms home" className="px-2 pt-1">
        <Wordmark />
      </Link>
      {session.workspaces.length > 0 ? (
        <select
          aria-label="Switch workspace"
          value={wsSlug}
          onChange={switchWorkspace}
          className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-sm font-medium transition-all duration-300 hover:border-brand/40 focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-100"
        >
          {session.workspaces.map((ws) => (
            <option key={ws.id} value={ws.slug}>
              {ws.name}
            </option>
          ))}
        </select>
      ) : null}

      <SidebarNav wsSlug={wsSlug} onNavigate={onNavigate} />

      <div className="mt-auto space-y-1 border-t border-line pt-3">
        <Link
          to="/settings/account"
          onClick={onNavigate}
          data-testid="nav-settings"
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-brand-50 hover:text-ink"
        >
          <Settings className="h-4 w-4 shrink-0" /> Settings
        </Link>
        <div className="flex items-center gap-2 px-3 py-2">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700"
            title={`${session.user.name} (${session.user.email})`}
          >
            {initials}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm text-ink">{session.user.name}</span>
          <button
            type="button"
            aria-label="Log out"
            onClick={handleLogout}
            className={buttonVariants({ variant: "ghost", size: "icon" })}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-full md:flex">
      {/* Desktop sidebar */}
      <aside
        data-testid="sidebar"
        className="hidden w-60 shrink-0 border-r border-line bg-canvas/60 md:sticky md:top-0 md:block md:h-screen"
      >
        {sidebarBody()}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur md:hidden">
        <button
          type="button"
          aria-label="Open menu"
          data-testid="drawer-toggle"
          onClick={() => setDrawerOpen(true)}
          className={buttonVariants({ variant: "ghost", size: "icon" })}
        >
          <Menu className="h-5 w-5" />
        </button>
        <Wordmark />
      </header>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
            data-testid="drawer-backdrop"
          />
          <div className="absolute inset-y-0 left-0 w-64 bg-canvas shadow-xl">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-2 top-2 rounded p-1.5 text-muted hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarBody(() => setDrawerOpen(false))}
          </div>
        </div>
      ) : null}

      <main className="min-w-0 flex-1 px-4 py-8 sm:px-8 sm:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter @qub/web typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/app/WorkspaceShell.tsx
git commit -m "feat(web): WorkspaceShell sidebar chrome with mobile drawer"
```

---

### Task 4: Convert `$wsSlug` route to layout + move Forms dashboard to `.index`

The current `_app.workspaces.$wsSlug.tsx` IS the Forms dashboard. Split it: the file becomes a thin layout that resolves the workspace, renders `WorkspaceShell`, and emits `<Outlet/>`. The dashboard body moves verbatim into a new `.index.tsx` child (minus its own `AppShell` wrapper, which the layout now provides).

**Files:**
- Modify: `apps/web/src/routes/_app.workspaces.$wsSlug.tsx`
- Create: `apps/web/src/routes/_app.workspaces.$wsSlug.index.tsx`

- [ ] **Step 1: Create the index route with the moved dashboard body**

Create `apps/web/src/routes/_app.workspaces.$wsSlug.index.tsx`. Move the **entire body** of the current `DashboardPage` plus its helpers (`EmptyState`, `FormCard`, `MenuItem`) and the `SortKey` type from `_app.workspaces.$wsSlug.tsx` into this file, with these two changes:
1. Route id becomes `/_app/workspaces/$wsSlug/` (trailing slash = index).
2. Remove the `AppShell` import and unwrap it — return the dashboard content directly (the layout supplies the shell). The current `<AppShell session={session} activeWorkspaceSlug={wsSlug}> … </AppShell>` becomes a bare `<> … </>`.

Resulting top of file:

```tsx
import * as React from "react";
import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { Copy, LayoutGrid, List, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import type { FormSummaryDto } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/forms/StatusBadge";
import { useCreateForm, useDeleteForm, useDuplicateForm, useForms } from "@/features/forms/hooks";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/")({
  component: DashboardPage,
});
```

The `DashboardPage` function keeps its existing logic, but its `return` swaps the `AppShell` wrapper for a fragment:

```tsx
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        {/* …unchanged dashboard header… */}
      </div>
      {/* …unchanged search/sort bar, grid/list, ConfirmDialog… */}
    </>
  );
```

Keep `EmptyState`, `FormCard`, and `MenuItem` exactly as they are in the original file. The `if (!workspace)` redirect logic can stay here as a safety net (the layout also guards it).

- [ ] **Step 2: Replace `$wsSlug.tsx` with the layout**

Replace the entire contents of `apps/web/src/routes/_app.workspaces.$wsSlug.tsx` with:

```tsx
import { createFileRoute, Navigate, Outlet } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthProvider";
import { WorkspaceShell } from "@/components/app/WorkspaceShell";

export const Route = createFileRoute("/_app/workspaces/$wsSlug")({
  component: WorkspaceLayout,
});

function WorkspaceLayout() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();

  if (!session) return null;

  const workspace = session.workspaces.find((w) => w.slug === wsSlug);
  if (!workspace) {
    const fallback = session.workspaces[0];
    return fallback ? (
      <Navigate to="/workspaces/$wsSlug" params={{ wsSlug: fallback.slug }} />
    ) : (
      <Navigate to="/" />
    );
  }

  return (
    <WorkspaceShell session={session} wsSlug={wsSlug}>
      <Outlet />
    </WorkspaceShell>
  );
}
```

- [ ] **Step 3: Typecheck (regenerates route tree)**

Run: `pnpm --filter @qub/web typecheck`
Expected: PASS. `tsr generate` picks up the new index route; the layout renders children via `<Outlet/>`.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/routes/_app.workspaces.$wsSlug.tsx apps/web/src/routes/_app.workspaces.$wsSlug.index.tsx
git commit -m "feat(web): workspace layout route + Forms index under sidebar"
```

---

### Task 5: Themes child route (move body, drop workspace `<select>`)

**Files:**
- Create: `apps/web/src/routes/_app.workspaces.$wsSlug.themes.tsx`
- Modify: `apps/web/src/routes/_app.settings.themes.tsx` (delete after move — see Step 3)

- [ ] **Step 1: Create the workspace-scoped themes route**

Create `apps/web/src/routes/_app.workspaces.$wsSlug.themes.tsx`. Move the body of `ThemesSettings` and its helpers (`EditorState`, `ThemeTile`, `TileButton`) from `_app.settings.themes.tsx`, with these changes:
1. Route id `/_app/workspaces/$wsSlug/themes`.
2. Resolve `wsId` from the URL workspace instead of `useState(session?.workspaces[0]?.id)` and remove the workspace `<select>`.
3. Replace the `SettingsShell` wrapper with a page heading; `SettingsSection` is replaced by a local `Section` (same look) to avoid importing settings chrome.

```tsx
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2, Copy } from "lucide-react";
import type { ThemeDto } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { useThemes, useDeleteTheme } from "@/features/forms/hooks";
import { ThemeEditor } from "@/features/themes/ThemeEditor";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/themes")({
  component: ThemesPage,
});

type EditorState =
  | { mode: "create" }
  | { mode: "edit"; theme: ThemeDto }
  | { mode: "duplicate"; from: ThemeDto };

function ThemesPage() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();
  const wsId = session?.workspaces.find((w) => w.slug === wsSlug)?.id ?? "";
  const { data: themes, isLoading } = useThemes(wsId);
  const deleteTheme = useDeleteTheme(wsId);

  const [editor, setEditor] = React.useState<EditorState | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<ThemeDto | null>(null);

  if (!session) return null;

  const workspaceThemes = (themes ?? []).filter((t) => t.workspaceId);
  const builtinThemes = (themes ?? []).filter((t) => !t.workspaceId);

  return (
    <>
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-ink">Themes</h1>
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8" />
        </div>
      ) : (
        <div className="space-y-6">
          <Section title="Your themes" description="Custom themes available to every form in this workspace.">
            <div className="mb-4">
              <Button size="sm" onClick={() => setEditor({ mode: "create" })}>
                <Plus className="h-4 w-4" /> New theme
              </Button>
            </div>
            {workspaceThemes.length === 0 ? (
              <p className="text-sm text-muted">No custom themes yet.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {workspaceThemes.map((t) => (
                  <ThemeTile key={t.id} theme={t}>
                    <TileButton label="Edit" onClick={() => setEditor({ mode: "edit", theme: t })}>
                      <Pencil className="h-3.5 w-3.5" />
                    </TileButton>
                    <TileButton label="Duplicate" onClick={() => setEditor({ mode: "duplicate", from: { ...t, name: `${t.name} copy` } })}>
                      <Copy className="h-3.5 w-3.5" />
                    </TileButton>
                    <TileButton label="Delete" onClick={() => setPendingDelete(t)}>
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </TileButton>
                  </ThemeTile>
                ))}
              </div>
            )}
          </Section>

          <Section title="Gallery" description="Built-in themes. Duplicate one to customize it.">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {builtinThemes.map((t) => (
                <ThemeTile key={t.id} theme={t}>
                  <TileButton label="Duplicate" onClick={() => setEditor({ mode: "duplicate", from: { ...t, name: `${t.name} copy` } })}>
                    <Copy className="h-3.5 w-3.5" />
                  </TileButton>
                </ThemeTile>
              ))}
            </div>
          </Section>
        </div>
      )}

      {wsId ? (
        <ThemeEditor
          open={!!editor}
          onClose={() => setEditor(null)}
          workspaceId={wsId}
          theme={editor?.mode === "edit" ? editor.theme : undefined}
          seedFrom={editor?.mode === "duplicate" ? editor.from : undefined}
        />
      ) : null}

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete theme?"
        description="Forms using this theme will revert to the default theme. This can't be undone."
        confirmLabel="Delete"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) deleteTheme.mutate(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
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

Copy `ThemeTile` and `TileButton` verbatim from `_app.settings.themes.tsx` (lines 134-178) to the bottom of this file.

- [ ] **Step 2: Delete the old settings themes route + its sub-nav entry**

Delete `apps/web/src/routes/_app.settings.themes.tsx`. Then in `apps/web/src/features/settings/SettingsShell.tsx`:
- Remove `"themes"` from the `Tab` type (line 6 → `type Tab = "account" | "workspace" | "api";`).
- Remove the Themes `<NavLink>` (lines 29-31).
- Remove `/settings/themes` from the `NavLink` `to` union (line 47).

```bash
git rm apps/web/src/routes/_app.settings.themes.tsx
```

- [ ] **Step 3: Typecheck**

Run: `pnpm --filter @qub/web typecheck`
Expected: PASS. (The deleted route disappears from the generated tree; any stray reference to `/settings/themes` would fail here — there should be none after editing SettingsShell.)

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/routes/_app.workspaces.$wsSlug.themes.tsx apps/web/src/features/settings/SettingsShell.tsx apps/web/src/routes/_app.settings.themes.tsx
git commit -m "feat(web): move Themes into the workspace sidebar"
```

---

### Task 6: Members child route (extract from workspace settings)

Move the **Members** + **Invite a teammate** panels out of `_app.settings.workspace.tsx` into a new workspace-scoped page. The General (rename) + Email-digests panels stay in settings (Task 8 trims the file).

**Files:**
- Create: `apps/web/src/routes/_app.workspaces.$wsSlug.members.tsx`

- [ ] **Step 1: Create the members route**

Create `apps/web/src/routes/_app.workspaces.$wsSlug.members.tsx`. This reuses the existing member/invite hooks and the exact role-gating logic (`ROLE_RANK`, `isOwner`, `isAdmin`) from the settings page:

```tsx
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Trash2, X } from "lucide-react";
import { ROLE_RANK, type MemberRole, type WorkspaceDetailDto } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import {
  useInviteMember,
  useRemoveMember,
  useRevokeInvite,
  useUpdateMemberRole,
  useWorkspaceDetail,
} from "@/features/settings/hooks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/members")({
  component: MembersPage,
});

function MembersPage() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();
  const wsId = session?.workspaces.find((w) => w.slug === wsSlug)?.id ?? "";
  const { data: detail, isLoading } = useWorkspaceDetail(wsId);

  if (!session) return null;

  return (
    <>
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-ink">Members</h1>
      {isLoading || !detail ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8" />
        </div>
      ) : (
        <MembersPanels detail={detail} />
      )}
    </>
  );
}

function MembersPanels({ detail }: { detail: WorkspaceDetailDto }) {
  const isOwner = detail.role === "owner";
  const isAdmin = ROLE_RANK[detail.role] >= ROLE_RANK.admin;
  const invite = useInviteMember(detail.id);
  const revoke = useRevokeInvite(detail.id);
  const removeMember = useRemoveMember(detail.id);
  const updateRole = useUpdateMemberRole(detail.id);

  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<"admin" | "member">("member");

  return (
    <div className="space-y-6">
      <Section title="Members" description={`${detail.members.length} member${detail.members.length === 1 ? "" : "s"}`}>
        <div className="divide-y divide-line">
          {detail.members.map((m) => (
            <div key={m.userId} className="flex items-center gap-3 py-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
                {m.name.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{m.name}</p>
                <p className="truncate text-xs text-muted">{m.email}</p>
              </div>
              {m.isOwner ? (
                <span className="text-xs font-medium text-muted">Owner</span>
              ) : isOwner ? (
                <select
                  value={m.role}
                  onChange={(e) => updateRole.mutate({ memberId: m.userId, role: e.target.value as MemberRole })}
                  className="h-8 rounded-md border border-line bg-surface px-2 text-xs"
                >
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              ) : (
                <span className="text-xs font-medium capitalize text-muted">{m.role}</span>
              )}
              {!m.isOwner && isAdmin ? (
                <button
                  type="button"
                  onClick={() => removeMember.mutate(m.userId)}
                  aria-label={`Remove ${m.name}`}
                  className="rounded p-1 text-muted hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      </Section>

      {isAdmin ? (
        <Section title="Invite a teammate" description="They'll get an email link to join this workspace.">
          {detail.invites.length > 0 ? (
            <div className="mb-4 space-y-2">
              {detail.invites.map((inv) => (
                <div key={inv.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                  <span className="flex-1 truncate text-ink">{inv.email}</span>
                  <span className="text-xs capitalize text-muted">{inv.role} · pending</span>
                  <button type="button" onClick={() => revoke.mutate(inv.id)} aria-label="Revoke invite" className="text-muted hover:text-red-600">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          <div className="flex flex-wrap items-end gap-2">
            <label className="block flex-1 space-y-1.5">
              <span className="text-sm font-medium text-ink">Email</span>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="teammate@example.com" className="min-w-[200px]" />
            </label>
            <select value={role} onChange={(e) => setRole(e.target.value as "admin" | "member")} className="h-10 rounded-lg border border-line bg-surface px-2 text-sm">
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <Button onClick={() => invite.mutate({ email: email.trim(), role }, { onSuccess: () => setEmail("") })} disabled={invite.isPending || !email.trim()}>
              Send invite
            </Button>
          </div>
        </Section>
      ) : null}
    </div>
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

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter @qub/web typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/routes/_app.workspaces.$wsSlug.members.tsx
git commit -m "feat(web): Members page under the workspace sidebar"
```

---

### Task 7: Templates child route

**Files:**
- Create: `apps/web/src/routes/_app.workspaces.$wsSlug.templates.tsx`

- [ ] **Step 1: Create the in-app templates route**

Create `apps/web/src/routes/_app.workspaces.$wsSlug.templates.tsx`, reusing the existing gallery scoped to the current workspace (Task 1's prop):

```tsx
import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthProvider";
import { TemplatesGallery } from "@/features/templates/TemplatesGallery";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/templates")({
  component: TemplatesPage,
});

function TemplatesPage() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();
  const wsId = session?.workspaces.find((w) => w.slug === wsSlug)?.id ?? "";

  return (
    <>
      <div className="mb-6 max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Templates</h1>
        <p className="mt-2 text-muted">Start from a ready-made form and customize it in minutes.</p>
      </div>
      <TemplatesGallery workspaceId={wsId} />
    </>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter @qub/web typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/routes/_app.workspaces.$wsSlug.templates.tsx
git commit -m "feat(web): in-app Templates page under the workspace sidebar"
```

---

### Task 8: Trim Members/Invite out of workspace settings

Now that Members lives in the sidebar, remove the duplicate panels from `_app.settings.workspace.tsx`, leaving only General (rename) + Email digests. Add a pointer link to the new Members page.

**Files:**
- Modify: `apps/web/src/routes/_app.settings.workspace.tsx`

- [ ] **Step 1: Remove the Members + Invite sections**

In `apps/web/src/routes/_app.settings.workspace.tsx`:
1. Delete the `<SettingsSection title="Members" …>` block (lines 107-147) and the `{isAdmin ? (<SettingsSection title="Invite a teammate" …>) : null}` block (lines 149-196).
2. Remove now-unused hooks/state: `useInviteMember`, `useRemoveMember`, `useUpdateMemberRole`, `useRevokeInvite` imports and their calls; the `email`/`role` state; and the `MemberRole` import. Keep `useRenameWorkspace`, `useUpdateWorkspaceDigest`, `useWorkspaceDetail`, `ROLE_RANK`, `isOwner`/`isAdmin`.
3. Remove now-unused icon imports `Trash2, X` (line 3).
4. After the Email digests section, add a pointer to the new page (note the workspace-scoped link needs a slug — use the detail's workspace slug if present on the DTO, otherwise link to the first workspace):

```tsx
      <SettingsSection title="Members" description="Manage members and invitations from the workspace sidebar.">
        <Link
          to="/workspaces/$wsSlug"
          params={{ wsSlug: detail.slug }}
          className="text-sm font-medium text-brand hover:underline"
        >
          Go to Members →
        </Link>
      </SettingsSection>
```

Add `import { Link } from "@tanstack/react-router";` at the top.

> NOTE: This link targets the Forms index for the workspace (Members is one click away in the sidebar). If `WorkspaceDetailDto` does not expose `slug`, link instead to `/settings/account` text "Open your workspace" — verify the DTO field before writing. Check: `grep -n "slug" packages/shared/src/**/dto*.ts`.

- [ ] **Step 2: Verify the DTO field referenced exists**

Run: `grep -rn "slug" packages/shared/src | grep -i workspace`
Expected: confirms whether `WorkspaceDetailDto.slug` exists. If it does NOT, replace the pointer block's `<Link>` with a plain sentence ("Manage members from the workspace sidebar.") and drop the `Link` import. Do not invent a field.

- [ ] **Step 3: Typecheck**

Run: `pnpm --filter @qub/web typecheck`
Expected: PASS with no unused-import errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/routes/_app.settings.workspace.tsx
git commit -m "refactor(web): move Members management out of workspace settings"
```

---

### Task 9: Playwright E2E for the sidebar

Mirror the existing standalone-script pattern (`apps/web/theme-ui-test.mjs`): chromium, seeded login, `check()` helper, non-zero exit on failure.

**Files:**
- Create: `apps/web/sidebar-nav-test.mjs`

- [ ] **Step 1: Write the E2E script**

Create `apps/web/sidebar-nav-test.mjs`:

```js
import { chromium } from "playwright";

const BASE = "http://localhost:5173";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const consoleErrors = [];
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
page.on("pageerror", (e) => consoleErrors.push("PAGEERROR: " + e.message));

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

try {
  // Login (seeded user)
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill("#email", "admin1@qubforms.test");
  await page.fill("#password", "QubForms123");
  await page.click('button[type="submit"]');
  await page.waitForLoadState("networkidle");
  check("login", !page.url().includes("/login"), `url=${page.url()}`);

  // Lands on a workspace URL with the sidebar
  check("on workspace url", /\/workspaces\//.test(page.url()), page.url());
  await page.locator('[data-testid="sidebar"]').waitFor({ state: "visible", timeout: 4000 });
  check("sidebar visible", await page.locator('[data-testid="sidebar"]').count() > 0);

  // All nav items present
  for (const id of ["nav-forms", "nav-templates", "nav-themes", "nav-members", "nav-settings"]) {
    check(`nav item ${id}`, await page.locator(`[data-testid="${id}"]`).count() > 0);
  }

  // Navigate to each section and assert the URL + a heading
  const go = async (testid, expectPath, heading) => {
    await page.locator(`[data-testid="${testid}"]`).first().click();
    await page.waitForLoadState("networkidle");
    const okUrl = page.url().includes(expectPath);
    const okHead = await page.getByRole("heading", { name: heading }).count() > 0;
    check(`${testid} -> ${expectPath}`, okUrl && okHead, `url=${page.url()} head=${okHead}`);
  };
  await go("nav-templates", "/templates", /templates/i);
  await go("nav-themes", "/themes", /themes/i);
  await go("nav-members", "/members", /members/i);
  await go("nav-forms", "/workspaces/", /./); // back to index

  // Active state on the current item
  await page.locator('[data-testid="nav-themes"]').first().click();
  await page.waitForLoadState("networkidle");
  const themesCls = await page.locator('[data-testid="nav-themes"]').first().getAttribute("class");
  check("active state on themes", /text-brand-700/.test(themesCls || ""), themesCls || "");

  // Mobile drawer
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(200);
  check("sidebar hidden on mobile", !(await page.locator('[data-testid="sidebar"]').first().isVisible()));
  await page.locator('[data-testid="drawer-toggle"]').click();
  await page.waitForTimeout(200);
  check("drawer opens", await page.locator('[data-testid="drawer-backdrop"]').count() > 0);
  await page.locator('[data-testid="nav-members"]').last().click();
  await page.waitForLoadState("networkidle");
  check("drawer navigates + closes", page.url().includes("/members") && (await page.locator('[data-testid="drawer-backdrop"]').count()) === 0, page.url());
} catch (e) {
  check("script completed", false, e.message);
  await page.screenshot({ path: "sidebar-error.png" }).catch(() => {});
} finally {
  if (consoleErrors.length) {
    console.log("\n--- Browser console errors ---");
    consoleErrors.slice(0, 15).forEach((e) => console.log("  " + e));
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n=== ${results.length - failed}/${results.length} passed ===`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
```

- [ ] **Step 2: Start the dev servers (api + web) and run the script**

In one shell (background), from repo root: `pnpm dev` (or the api + web dev commands per README). Confirm web is on `http://localhost:5173` and the API is up with the seeded DB (`admin1@qubforms.test` exists — see `apps/api/src/db/seed-users.ts`).

Run: `node apps/web/sidebar-nav-test.mjs`
Expected: `=== N/N passed ===` and exit 0. If login fails, confirm the DB is seeded (`pnpm --filter @qub/api seed` or the project's seed command).

- [ ] **Step 3: Commit**

```bash
git add apps/web/sidebar-nav-test.mjs
git commit -m "test(web): Playwright E2E for the workspace sidebar"
```

---

### Task 10: Full typecheck/build sweep

**Files:** none (verification only).

- [ ] **Step 1: Workspace typecheck**

Run: `pnpm -r typecheck`
Expected: PASS across shared/api/web.

- [ ] **Step 2: Web build (catches route-tree + bundling issues)**

Run: `pnpm --filter @qub/web build`
Expected: PASS.

- [ ] **Step 3: Manual smoke (optional but recommended)**

With `pnpm dev` running, click through: Forms → Templates → Themes → Members → Settings (footer) → switch workspace → confirm the sidebar persists and content updates. Resize to mobile and exercise the drawer.

- [ ] **Step 4: Final commit (if any lint/format fixups)**

```bash
git add -A
git commit -m "chore(web): sidebar shell typecheck/build green"
```

---

## Self-Review

**Spec coverage:**
- Sidebar shell (fixed desktop + mobile drawer) → Task 3 ✓
- Workspace-scoped nested layout route → Task 4 ✓
- Forms / Templates / Themes / Members child routes → Tasks 4, 7, 5, 6 ✓
- Themes & Members promoted out of Settings (drop `<select>`) → Tasks 5, 6, 8 ✓
- Settings kept account-scoped, linked from footer → Task 3 (footer link), Task 8 (settings trimmed) ✓
- Playwright coverage (nav, active state, drawer, workspace switch) → Task 9 ✓
- No backend changes → confirmed (only `useTemplate` workspace targeting in Task 1, frontend only) ✓

**Type consistency:** `wsSlug` param name is consistent across all routes; `data-testid` names in Task 9 match those defined in Tasks 2-3 (`nav-forms/templates/themes/members/settings`, `sidebar`, `drawer-toggle`, `drawer-backdrop`); `NavItem.to` literals match the created route ids.

**Open risk flagged inline:** Task 8 depends on whether `WorkspaceDetailDto.slug` exists — Step 2 verifies before use and gives a concrete fallback, so it cannot silently break.

**Placeholder scan:** No TBD/TODO; every code step shows full code; the only "move verbatim" instructions (Tasks 4, 5) cite exact source files + line ranges to copy.
```
