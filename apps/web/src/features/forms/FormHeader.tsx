import * as React from "react";
import { Link } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import type { FormDetailDto } from "@qub/shared";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/forms/StatusBadge";
import { EditableFormTitle, FormBreadcrumbs } from "./FormBreadcrumbs";

type Tab = "create" | "connect" | "share" | "results";

/** Shared top bar for the form workspace tabs (spec §4.7), used by Connect /
 * Share / Results so navigation between them is consistent. Renders breadcrumbs
 * back to the workspace and an inline-editable title. */
export function FormHeader({ form, active }: { form: FormDetailDto; active: Tab }) {
  const formId = form.id;
  return (
    <header className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-2 sm:gap-3 sm:px-4">
      <FormBreadcrumbs workspaceId={form.workspaceId} />
      <EditableFormTitle
        formId={formId}
        workspaceId={form.workspaceId}
        title={form.title}
        className="max-w-[180px] flex-1 sm:max-w-[220px]"
      />
      <div className="hidden sm:block">
        <StatusBadge status={form.status} />
      </div>

      <nav className="order-3 flex w-full overflow-x-auto rounded-lg border border-line p-0.5 text-sm [scrollbar-width:none] sm:order-none sm:mx-auto sm:w-auto [&::-webkit-scrollbar]:hidden">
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
        <Eye className="h-4 w-4" /> <span className="hidden sm:inline">Preview</span>
      </Link>
    </header>
  );
}

function tabClass(active: boolean): string {
  return (
    "flex-1 rounded-md px-3 py-1 text-center font-medium sm:flex-none " +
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
