import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Monitor, Smartphone, X } from "lucide-react";
import type { FormDetailDto, PublicFormDto } from "@qub/shared";
import { useForm } from "@/features/forms/hooks";
import { FormBreadcrumbs } from "@/features/forms/FormBreadcrumbs";
import { FormFlow } from "@/renderer/FormFlow";
import { FullPageSpinner } from "@/components/ui/spinner";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/_app/form/$formId/preview")({
  component: PreviewPage,
});

/** Map the builder's draft form detail to the public renderer shape. */
function detailToPublic(form: FormDetailDto): PublicFormDto {
  return {
    id: form.id,
    slug: form.slug,
    title: form.title,
    settings: form.settings,
    theme: form.theme,
    fields: form.fields,
    welcomeScreen: form.welcomeScreen,
    endings: form.endings,
    logic: form.logic,
    variables: form.variables,
    hiddenFields: [],
  };
}

function PreviewPage() {
  const { formId } = Route.useParams();
  const { data: form, isLoading } = useForm(formId);
  const [device, setDevice] = React.useState<"desktop" | "mobile">("desktop");

  if (isLoading) return <FullPageSpinner />;
  if (!form) return null;

  return (
    <div className="flex h-dvh flex-col bg-stone-100">
      <header className="flex min-h-14 items-center justify-between border-b border-line bg-surface px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <FormBreadcrumbs workspaceId={form.workspaceId} />
          <span className="truncate text-sm font-medium text-muted">Preview · {form.title}</span>
        </div>
        <div className="flex items-center gap-1">
          <DeviceBtn active={device === "desktop"} onClick={() => setDevice("desktop")}>
            <Monitor className="h-4 w-4" />
          </DeviceBtn>
          <DeviceBtn active={device === "mobile"} onClick={() => setDevice("mobile")}>
            <Smartphone className="h-4 w-4" />
          </DeviceBtn>
          <Link
            to="/form/$formId/create"
            params={{ formId }}
            aria-label="Close preview"
            className="ml-2 rounded p-1.5 text-muted hover:bg-canvas hover:text-ink"
          >
            <X className="h-4 w-4" />
          </Link>
        </div>
      </header>
      <div className="flex flex-1 items-center justify-center overflow-hidden p-0 sm:p-4">
        <div
          className={cn(
            "h-full w-full overflow-hidden border-line shadow-lg sm:rounded-xl sm:border",
            device === "mobile" ? "sm:max-w-sm" : "sm:max-w-5xl",
          )}
        >
          {/* `key` resets the flow when toggling device. */}
          <FormFlow key={device} form={detailToPublic(form)} mode="preview" />
        </div>
      </div>
    </div>
  );
}

function DeviceBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("flex h-10 w-10 items-center justify-center rounded-lg", active ? "bg-ink text-white" : "text-muted hover:bg-canvas")}
    >
      {children}
    </button>
  );
}
