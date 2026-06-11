import * as React from "react";
import { Link } from "@tanstack/react-router";
import { BarChart3, Check, Eye, Link2, Loader2, Palette, Send, Settings } from "lucide-react";
import type { FormDetailDto } from "@qub/shared";
import { Logo } from "@/components/brand/Logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/forms/StatusBadge";
import type { SaveState } from "./useAutosave";

export function BuilderTopBar({
  form,
  workspaceSlug,
  saveState,
  onTitleChange,
  onOpenDesign,
  onOpenSettings,
  onPublish,
  isPublishing,
}: {
  form: FormDetailDto;
  workspaceSlug: string | undefined;
  saveState: SaveState;
  onTitleChange: (title: string) => void;
  onOpenDesign: () => void;
  onOpenSettings: () => void;
  onPublish: () => void;
  isPublishing: boolean;
}) {
  const [title, setTitle] = React.useState(form.title);
  React.useEffect(() => setTitle(form.title), [form.title]);

  return (
    <header className="border-b border-line bg-surface">
      <div className="flex min-w-0 items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4">
        {workspaceSlug ? (
          <Link to="/workspaces/$wsSlug" params={{ wsSlug: workspaceSlug }} aria-label="Back to dashboard">
            <Logo className="h-7 w-7" />
          </Link>
        ) : (
          <Logo className="h-7 w-7" />
        )}

        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={() => title !== form.title && onTitleChange(title)}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          className="min-w-0 max-w-xs flex-1 rounded px-2 py-1 text-sm font-semibold text-ink hover:bg-canvas focus:bg-canvas focus:outline-none"
          aria-label="Form title"
        />

        <div className="hidden sm:block">
          <StatusBadge status={form.status} />
        </div>
        <div className="hidden md:block">
          <SaveIndicator state={saveState} />
        </div>
        <div className="relative ml-auto shrink-0">
          <Button variant="brand" size="sm" onClick={onPublish} disabled={isPublishing}>
            {isPublishing ? "Publishing..." : form.status === "published" ? "Update" : "Publish"}
          </Button>
          {form.hasUnpublishedChanges ? (
            <span
              className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-500"
              title="Unpublished changes"
            />
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-1 overflow-x-auto border-t border-line/70 px-2 py-1.5 [scrollbar-width:none] sm:justify-end sm:border-t-0 sm:px-4 sm:pt-0 [&::-webkit-scrollbar]:hidden">
        <Link
          to="/form/$formId/connect"
          params={{ formId: form.id }}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <Send className="h-4 w-4" /> Connect
        </Link>
        <Link
          to="/form/$formId/share"
          params={{ formId: form.id }}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <Link2 className="h-4 w-4" /> Share
        </Link>
        <Link
          to="/form/$formId/results"
          params={{ formId: form.id }}
          search={{ view: "insights" }}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <BarChart3 className="h-4 w-4" /> Results
        </Link>
        <Link
          to="/form/$formId/preview"
          params={{ formId: form.id }}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <Eye className="h-4 w-4" /> Preview
        </Link>
        <Button variant="ghost" size="sm" onClick={onOpenDesign}>
          <Palette className="h-4 w-4" /> Design
        </Button>
        <Button variant="ghost" size="sm" onClick={onOpenSettings}>
          <Settings className="h-4 w-4" /> Settings
        </Button>
      </div>
    </header>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  if (state === "saving") {
    return (
      <span className="flex items-center gap-1 text-xs text-muted">
        <Loader2 className="h-3 w-3 animate-spin" /> Saving...
      </span>
    );
  }
  if (state === "saved") {
    return (
      <span className="flex items-center gap-1 text-xs text-muted">
        <Check className="h-3 w-3" /> Saved
      </span>
    );
  }
  return null;
}
