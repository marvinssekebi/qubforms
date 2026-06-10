import * as React from "react";
import { Link } from "@tanstack/react-router";
import type { AuthSession } from "@qub/shared";
import { AppShell } from "@/components/app/AppShell";

type Tab = "account" | "workspace" | "api";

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
      <h1 className="mb-6 text-2xl font-bold tracking-tight text-ink">Settings</h1>
      <div className="grid gap-8 sm:grid-cols-[180px_1fr]">
        <nav className="flex gap-1 sm:flex-col">
          <NavLink to="/settings/account" active={active === "account"}>
            Account
          </NavLink>
          <NavLink to="/settings/workspace" active={active === "workspace"}>
            Workspace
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
  to: "/settings/account" | "/settings/workspace" | "/settings/api";
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      className={
        "rounded-lg px-3 py-2 text-sm font-medium " +
        (active ? "bg-brand-50 text-brand" : "text-muted hover:bg-canvas hover:text-ink")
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
    <section className="rounded-card border border-line bg-surface p-5">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}
