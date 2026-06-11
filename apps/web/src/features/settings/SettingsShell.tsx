import * as React from "react";
import { Link } from "@tanstack/react-router";
import type { AuthSession } from "@qub/shared";
import { AppShell } from "@/components/app/AppShell";

type Tab = "account" | "workspace" | "themes" | "api";

/** Settings chrome: app shell + a left sub-nav across the settings pages (§4.9). */
export function SettingsShell({
  session,
  active,
  children,
}: {
  session: AuthSession;
  active: Tab;
  children: React.ReactNode;
}) {
  return (
    <AppShell session={session}>
      <h1 className="mb-8 text-3xl font-bold tracking-tight text-ink">Settings</h1>
      <div className="grid gap-8 sm:grid-cols-[180px_1fr] lg:gap-12">
        <nav className="flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-col sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden">
          <NavLink to="/settings/account" active={active === "account"}>
            Account
          </NavLink>
          <NavLink to="/settings/workspace" active={active === "workspace"}>
            Workspace
          </NavLink>
          <NavLink to="/settings/themes" active={active === "themes"}>
            Themes
          </NavLink>
          <NavLink to="/settings/api" active={active === "api"}>
            API & keys
          </NavLink>
        </nav>
        <div className="min-w-0 space-y-6">{children}</div>
      </div>
    </AppShell>
  );
}

function NavLink({
  to,
  active,
  children,
}: {
  to: "/settings/account" | "/settings/workspace" | "/settings/themes" | "/settings/api";
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      className={
        "shrink-0 rounded-lg border-b-2 px-3 py-2 text-sm font-medium transition-all duration-300 " +
        (active
          ? "border-brand bg-brand-50 text-brand-700"
          : "border-transparent text-muted hover:bg-brand-50 hover:text-ink")
      }
    >
      {children}
    </Link>
  );
}

export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}
