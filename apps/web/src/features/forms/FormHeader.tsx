import * as React from "react";
import { Link } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import type { FormStatus } from "@qub/shared";
import { Logo } from "@/components/brand/Logo";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/forms/StatusBadge";

type Tab = "create" | "connect" | "share" | "results";

/** Shared top bar for the form workspace tabs (spec §4.7), used by Connect /
 * Share / Results so navigation between them is consistent. */
export function FormHeader({
  formId,
  title,
  status,
  active,
}: {
  formId: string;
  title: string;
  status: FormStatus;
  active: Tab;
}) {
  return (
    <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2">
      <Link to="/form/$formId/create" params={{ formId }} aria-label="Back to builder">
        <Logo className="h-7 w-7" />
      </Link>
      <span className="max-w-[220px] truncate text-sm font-semibold text-ink">{title}</span>
      <StatusBadge status={status} />

      <nav className="mx-auto flex rounded-lg border border-line p-0.5 text-sm">
        <TabLink to="/form/$formId/create" formId={formId} active={active === "create"}>
          Create
        </TabLink>
        <TabLink to="/form/$formId/connect" formId={formId} active={active === "connect"}>
          Connect
        </TabLink>
        <TabLink to="/form/$formId/share" formId={formId} active={active === "share"}>
          Share
        </TabLink>
        <Link
          to="/form/$formId/results"
          params={{ formId }}
          search={{ view: "insights" }}
          className={tabClass(active === "results")}
        >
          Results
        </Link>
      </nav>

      <Link
        to="/form/$formId/preview"
        params={{ formId }}
        className={`ml-auto ${buttonVariants({ variant: "ghost", size: "sm" })}`}
      >
        <Eye className="h-4 w-4" /> Preview
      </Link>
    </header>
  );
}

function tabClass(active: boolean): string {
  return (
    "rounded-md px-3 py-1 font-medium " +
    (active ? "bg-ink text-white" : "text-muted hover:text-ink")
  );
}

function TabLink({
  to,
  formId,
  active,
  children,
}: {
  to: "/form/$formId/create" | "/form/$formId/connect" | "/form/$formId/share";
  formId: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link to={to} params={{ formId }} className={tabClass(active)}>
      {children}
    </Link>
  );
}
