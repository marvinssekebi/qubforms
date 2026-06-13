import * as React from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { Logo } from "@/components/brand/Logo";
import { useUpdateForm } from "@/features/forms/hooks";
import { cn } from "@/lib/cn";

/**
 * Logo + workspace crumb shown at the start of every form sub-page header
 * (Builder / Connect / Share / Results), so users can always jump back to the
 * workspace dashboard. The workspace name/slug isn't on `FormDetailDto`, so we
 * resolve it from the auth session by `workspaceId` (same trick the builder uses).
 */
export function FormBreadcrumbs({ workspaceId }: { workspaceId: string }) {
  const { session } = useAuth();
  const ws = session?.workspaces.find((w) => w.id === workspaceId);

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 shrink-0 items-center gap-1.5">
      {ws ? (
        <Link to="/workspaces/$wsSlug" params={{ wsSlug: ws.slug }} aria-label="Back to dashboard">
          <Logo className="h-7 w-7" />
        </Link>
      ) : (
        <Logo className="h-7 w-7" />
      )}
      {ws ? (
        <>
          <Link
            to="/workspaces/$wsSlug"
            params={{ wsSlug: ws.slug }}
            className="hidden max-w-[160px] truncate text-sm text-muted hover:text-ink sm:block"
          >
            {ws.name}
          </Link>
          <ChevronRight className="hidden h-4 w-4 shrink-0 text-muted sm:block" aria-hidden />
        </>
      ) : null}
    </nav>
  );
}

/**
 * Inline-editable form title. Self-contained: saves through `useUpdateForm`
 * on blur / Enter, reverts on Escape or empty input. Follows the same
 * controlled-input idiom as the builder's top bar so behaviour is consistent
 * across pages.
 */
export function EditableFormTitle({
  formId,
  workspaceId,
  title,
  className,
}: {
  formId: string;
  workspaceId: string;
  title: string;
  className?: string;
}) {
  const update = useUpdateForm(formId, workspaceId);
  const [value, setValue] = React.useState(title);
  React.useEffect(() => setValue(title), [title]);

  function commit() {
    const next = value.trim();
    if (!next) {
      setValue(title); // never allow an empty title
      return;
    }
    if (next !== title) update.mutate({ title: next });
  }

  return (
    <input
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          setValue(title);
          event.currentTarget.blur();
        }
      }}
      aria-label="Form title"
      className={cn(
        "min-w-0 rounded px-2 py-1 text-sm font-semibold text-ink hover:bg-canvas focus:bg-canvas focus:outline-none",
        className,
      )}
    />
  );
}
