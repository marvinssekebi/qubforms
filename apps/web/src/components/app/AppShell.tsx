import * as React from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, Settings } from "lucide-react";
import type { AuthSession } from "@qub/shared";
import { Wordmark } from "@/components/brand/Wordmark";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/auth/AuthProvider";

/**
 * Authenticated app chrome: brand header, workspace switcher (native <select>),
 * user identity, and logout. Wraps the workspace-scoped pages.
 */
export function AppShell({
  session,
  activeWorkspaceSlug,
  children,
}: {
  session: AuthSession;
  activeWorkspaceSlug?: string;
  children: React.ReactNode;
}) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const initials = session.user.name.slice(0, 1).toUpperCase();

  function switchWorkspace(e: React.ChangeEvent<HTMLSelectElement>) {
    navigate({ to: `/workspaces/${e.target.value}` });
  }

  async function handleLogout() {
    await logout();
    navigate({ to: "/login" });
  }

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-8 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <Link to="/" aria-label="Qub-Forms home">
              <Wordmark showText={false} className="sm:hidden" logoClassName="h-8 w-8" />
              <Wordmark className="hidden sm:inline-flex" />
            </Link>
            {session.workspaces.length > 0 ? (
              <select
                aria-label="Switch workspace"
                value={activeWorkspaceSlug ?? session.workspaces[0]!.slug}
                onChange={switchWorkspace}
                className="h-9 min-w-0 max-w-36 rounded-lg border border-line bg-surface px-2 text-sm font-medium transition-all duration-300 hover:border-brand/40 focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-100 sm:max-w-56 sm:px-3"
              >
                {session.workspaces.map((ws) => (
                  <option key={ws.id} value={ws.slug}>
                    {ws.name}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <Link
              to="/settings/account"
              aria-label="Settings"
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <Settings className="h-4 w-4" />
            </Link>
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700"
              title={`${session.user.name} (${session.user.email})`}
            >
              {initials}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="px-2.5 sm:px-3.5"
              aria-label="Log out"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4 sm:hidden" />
              <span className="hidden sm:inline">Log out</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-14">{children}</main>
    </div>
  );
}
