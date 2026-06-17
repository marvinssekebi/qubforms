import * as React from "react";
import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { Copy, LayoutGrid, List, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import type { FormSummaryDto } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/forms/StatusBadge";
import {
  useCreateForm,
  useDeleteForm,
  useDuplicateForm,
  useForms,
} from "@/features/forms/hooks";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/")({
  component: DashboardPage,
});

type SortKey = "updated" | "name" | "responses";

function DashboardPage() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();
  const navigate = useNavigate();
  const [search, setSearch] = React.useState("");
  const [sort, setSort] = React.useState<SortKey>("updated");
  const [view, setView] = React.useState<"grid" | "list">("grid");
  const [toDelete, setToDelete] = React.useState<FormSummaryDto | null>(null);

  // All hooks must run unconditionally and in a stable order, so derive the
  // workspace from an optional session and call hooks before any early return.
  const workspace = session?.workspaces.find((w) => w.slug === wsSlug);

  const createForm = useCreateForm(workspace?.id ?? "");
  const duplicateForm = useDuplicateForm(workspace?.id ?? "");
  const deleteForm = useDeleteForm(workspace?.id ?? "");
  const { data: forms, isLoading } = useForms(workspace?.id ?? "");

  if (!session) return null;

  if (!workspace) {
    const fallback = session.workspaces[0];
    return fallback ? (
      <Navigate to="/workspaces/$wsSlug" params={{ wsSlug: fallback.slug }} />
    ) : (
      <Navigate to="/" />
    );
  }

  const filtered = (forms ?? [])
    .filter((f) => f.title.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sort === "name") return a.title.localeCompare(b.title);
      if (sort === "responses") return b.responseCount - a.responseCount;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  async function handleCreate() {
    const form = await createForm.mutateAsync("Untitled form");
    navigate({ to: "/form/$formId/create", params: { formId: form.id } });
  }

  return (
    <>
      <div className="flex flex-col items-stretch justify-between gap-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-muted">Your workspace</p>
          <h1 className="mt-2 break-words font-display text-4xl font-bold tracking-[-0.02em] text-ink sm:text-5xl">
            {workspace.name}
          </h1>
          <p className="mt-3 text-sm text-muted">
            Create, share, and learn from every response.
          </p>
        </div>
        <Button variant="brand" size="lg" className="w-full sm:w-auto" onClick={handleCreate} disabled={createForm.isPending}>
          <Plus className="h-4 w-4" /> Create a form
        </Button>
      </div>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-black/10 pb-5 sm:mt-10 sm:flex sm:flex-wrap sm:items-center">
        <Input
          placeholder="Search forms…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="col-span-2 w-full sm:col-span-1 sm:max-w-xs"
        />
        <select
          aria-label="Sort by"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className="h-11 min-w-0 rounded-xl border border-line bg-surface px-3 text-sm sm:flex-none"
        >
          <option value="updated">Last updated</option>
          <option value="name">Name</option>
          <option value="responses">Responses</option>
        </select>
        <div className="ml-auto flex rounded-xl border border-line bg-surface p-1">
          <button
            type="button"
            aria-label="Grid view"
            onClick={() => setView("grid")}
            className={`rounded-lg p-2 ${view === "grid" ? "bg-ink text-white" : "text-muted"}`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="List view"
            onClick={() => setView("list")}
            className={`rounded-lg p-2 ${view === "list" ? "bg-ink text-white" : "text-muted"}`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="mt-16 flex justify-center">
          <Spinner className="h-8 w-8" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState onCreate={handleCreate} hasForms={(forms ?? []).length > 0} />
      ) : (
        <div
          className={
            view === "grid"
              ? "mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
              : "mt-6 flex flex-col gap-2"
          }
        >
          {filtered.map((form) => (
            <FormCard
              key={form.id}
              form={form}
              view={view}
              onOpen={() => navigate({ to: "/form/$formId/create", params: { formId: form.id } })}
              onDuplicate={() => duplicateForm.mutate(form.id)}
              onDelete={() => setToDelete(form)}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!toDelete}
        destructive
        title={`Delete "${toDelete?.title}"?`}
        description="This moves the form to Trash. You can restore it for 30 days."
        confirmLabel="Move to Trash"
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) deleteForm.mutate(toDelete.id);
          setToDelete(null);
        }}
      />
    </>
  );
}

function EmptyState({ onCreate, hasForms }: { onCreate: () => void; hasForms: boolean }) {
  return (
    <div className="mt-10 rounded-card border border-dashed border-line bg-surface/70 px-5 py-12 text-center sm:p-16">
      <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-ink">
        {hasForms ? "No forms match your search" : "No forms yet"}
      </h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
        {hasForms
          ? "Try a different search term."
          : "Create your first conversational form and start collecting responses."}
      </p>
      {!hasForms ? (
        <Button variant="brand" className="mt-5" onClick={onCreate}>
          <Plus className="h-4 w-4" /> Create a form
        </Button>
      ) : null}
    </div>
  );
}

function FormCard({
  form,
  view,
  onOpen,
  onDuplicate,
  onDelete,
}: {
  form: FormSummaryDto;
  view: "grid" | "list";
  onOpen: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const [menu, setMenu] = React.useState(false);
  return (
    <div
      className={`group relative rounded-card border border-line bg-surface p-5 shadow-card transition-all hover:-translate-y-1 hover:border-ink/15 hover:shadow-pop ${
        menu ? "z-30" : ""
      } ${
        view === "list" ? "flex min-h-0 items-start justify-between gap-3 sm:items-center" : "min-h-40 sm:min-h-44"
      }`}
    >
      <button type="button" onClick={onOpen} className="block min-w-0 flex-1 text-left">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-ink">{form.title}</h3>
          {form.hasUnpublishedChanges ? (
            <span className="h-2 w-2 rounded-full bg-warning" title="Unpublished changes" />
          ) : null}
        </div>
        <div className={`${view === "list" ? "mt-3 sm:mt-2" : "mt-9 sm:mt-12"} flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted`}>
          <StatusBadge status={form.status} />
          <span>{form.responseCount} responses</span>
          <span>{form.completionRate}% completion</span>
        </div>
      </button>

      <div className="relative">
        <button
          type="button"
          aria-label="Form actions"
          onClick={() => setMenu((m) => !m)}
          className="rounded p-1.5 text-muted hover:bg-canvas hover:text-ink"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
        {menu ? (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
            <div className="absolute right-0 z-50 mt-1 w-40 rounded-lg border border-line bg-surface py-1 shadow-lg">
              <MenuItem icon={<Copy className="h-4 w-4" />} onClick={() => { setMenu(false); onDuplicate(); }}>
                Duplicate
              </MenuItem>
              <MenuItem icon={<Trash2 className="h-4 w-4" />} destructive onClick={() => { setMenu(false); onDelete(); }}>
                Delete
              </MenuItem>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

function MenuItem({
  icon,
  children,
  onClick,
  destructive,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-canvas ${
        destructive ? "text-red-600" : "text-ink"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}
