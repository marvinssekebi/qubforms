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
  const role = session.workspaces.find((w) => w.slug === wsSlug)?.role ?? "member";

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

      <SidebarNav wsSlug={wsSlug} role={role} onNavigate={onNavigate} />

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
