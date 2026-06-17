import * as React from "react";
import { Link, useNavigate, useLocation } from "@tanstack/react-router";
import { LogOut, Settings, Menu, X } from "lucide-react";
import type { AuthSession } from "@qub/shared";
import { Wordmark } from "@/components/brand/Wordmark";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/auth/AuthProvider";
import { SidebarNav } from "./SidebarNav";
import { SIDEBAR_NAV_ITEMS } from "./sidebar-nav-items";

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
  const workspace = session.workspaces.find((w) => w.slug === wsSlug);
  const role = workspace?.role ?? "member";
  const currentSection =
    SIDEBAR_NAV_ITEMS.find((item) => {
      const path = item.to.replace("$wsSlug", wsSlug);
      return item.exact ? location.pathname === path : location.pathname.startsWith(path);
    }) ?? SIDEBAR_NAV_ITEMS[0]!;
  const CurrentSectionIcon = currentSection.icon;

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
    <div className="flex h-full flex-col gap-5 p-4">
      <Link to="/" aria-label="Qub-Forms home" className="px-1 pt-1">
        <Wordmark />
      </Link>
      {session.workspaces.length > 0 ? (
        <select
          aria-label="Switch workspace"
          value={wsSlug}
          onChange={switchWorkspace}
          className="h-10 w-full rounded-lg border border-ink/10 bg-white px-3 text-sm font-semibold shadow-sm transition-all hover:border-ink/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-100"
        >
          {session.workspaces.map((ws) => (
            <option key={ws.id} value={ws.slug}>
              {ws.name}
            </option>
          ))}
        </select>
      ) : null}

      <SidebarNav wsSlug={wsSlug} role={role} onNavigate={onNavigate} />

      <div className="mt-auto space-y-1 border-t border-black/10 pt-3">
        <Link
          to="/settings/account"
          onClick={onNavigate}
          data-testid="nav-settings"
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted hover:bg-black/[0.055] hover:text-ink"
        >
          <Settings className="h-4 w-4 shrink-0" /> Settings
        </Link>
        <div className="flex items-center gap-2 px-3 py-2">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white"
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
    <div className="min-h-full bg-canvas md:flex">
      {/* Desktop sidebar */}
      <aside
        data-testid="sidebar"
        className="hidden w-64 shrink-0 border-r border-line bg-[#f3efe9] md:sticky md:top-0 md:block md:h-screen"
      >
        {sidebarBody()}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
            data-testid="drawer-backdrop"
          />
          <div className="absolute inset-y-0 left-0 w-[min(20rem,88vw)] bg-[#f3efe9] shadow-xl">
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

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-black/10 bg-canvas/90 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-[88rem] items-center gap-3 px-3 sm:px-8 md:h-[4.5rem] xl:px-10">
            <button
              type="button"
              aria-label="Open menu"
              data-testid="drawer-toggle"
              onClick={() => setDrawerOpen(true)}
              className={`${buttonVariants({ variant: "ghost", size: "icon" })} md:hidden`}
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-black/10 bg-white shadow-sm">
                <CurrentSectionIcon className="h-4 w-4 text-ink" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold leading-tight text-ink">
                  {currentSection.label}
                </p>
                <p className="mt-0.5 hidden truncate text-xs text-muted sm:block">
                  {workspace?.name ?? "Workspace"}
                </p>
              </div>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <span className="hidden rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] font-semibold capitalize text-muted shadow-sm sm:inline-flex">
                {role}
              </span>
              <Link
                to="/settings/account"
                aria-label="Account settings"
                title={`${session.user.name} - account settings`}
                className="grid h-9 w-9 place-items-center rounded-full bg-ink text-sm font-semibold text-white shadow-sm transition-transform hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2"
              >
                {initials}
              </Link>
            </div>
          </div>
        </header>

        <main className="min-w-0 px-4 py-7 sm:px-8 sm:py-10 xl:px-10 xl:py-12">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
