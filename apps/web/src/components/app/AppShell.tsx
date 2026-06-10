import * as React from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Settings } from "lucide-react";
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
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-4">
            <Link to="/" aria-label="Qub-Forms home">
              <Wordmark />
            </Link>
            {session.workspaces.length > 0 ? (
              <select
                aria-label="Switch workspace"
                value={activeWorkspaceSlug ?? session.workspaces[0]!.slug}
                onChange={switchWorkspace}
                className="h-9 rounded-lg border border-line bg-surface px-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              >
                {session.workspaces.map((ws) => (
                  <option key={ws.id} value={ws.slug}>
                    {ws.name}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/settings/account"
              aria-label="Settings"
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <Settings className="h-4 w-4" />
            </Link>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700"
              title={`${session.user.name} (${session.user.email})`}
            >
              {initials}
            </span>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              Log out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
