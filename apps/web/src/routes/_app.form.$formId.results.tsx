import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, PenLine } from "lucide-react";
import { useForm } from "@/features/forms/hooks";
import { EditableFormTitle, FormBreadcrumbs } from "@/features/forms/FormBreadcrumbs";
import { buttonVariants } from "@/components/ui/button";
import { FullPageSpinner } from "@/components/ui/spinner";
import { StatusBadge } from "@/components/forms/StatusBadge";
import { InsightsView } from "@/features/results/InsightsView";
import { SummaryView } from "@/features/results/SummaryView";
import { ResponsesView } from "@/features/results/ResponsesView";

type ResultsView = "insights" | "summary" | "responses";
const VIEWS: ResultsView[] = ["insights", "summary", "responses"];

export const Route = createFileRoute("/_app/form/$formId/results")({
  validateSearch: (search: Record<string, unknown>): { view: ResultsView } => {
    const view = search.view as ResultsView;
    return { view: VIEWS.includes(view) ? view : "insights" };
  },
  component: ResultsPage,
});

function ResultsPage() {
  const { formId } = Route.useParams();
  const { view } = Route.useSearch();
  const { data: form, isLoading } = useForm(formId);

  if (isLoading) return <FullPageSpinner />;
  if (!form) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-muted">This form could not be loaded.</p>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-canvas">
      <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2">
        <FormBreadcrumbs workspaceId={form.workspaceId} />
        <EditableFormTitle
          formId={formId}
          workspaceId={form.workspaceId}
          title={form.title}
          className="max-w-[200px]"
        />
        <StatusBadge status={form.status} />

        <nav className="mx-auto flex rounded-lg border border-line p-0.5 text-sm">
          {VIEWS.map((v) => (
            <Link
              key={v}
              to="/form/$formId/results"
              params={{ formId }}
              search={{ view: v }}
              className={
                "rounded-md px-3 py-1 font-medium capitalize " +
                (view === v ? "bg-ink text-white" : "text-muted hover:text-ink")
              }
            >
              {v}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link
            to="/form/$formId/create"
            params={{ formId }}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <PenLine className="h-4 w-4" /> Edit
          </Link>
          <Link
            to="/form/$formId/preview"
            params={{ formId }}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <Eye className="h-4 w-4" /> Preview
          </Link>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-4xl">
          {view === "insights" ? (
            <InsightsView formId={formId} />
          ) : view === "summary" ? (
            <SummaryView formId={formId} />
          ) : (
            <ResponsesView form={form} />
          )}
        </div>
      </main>
    </div>
  );
}
