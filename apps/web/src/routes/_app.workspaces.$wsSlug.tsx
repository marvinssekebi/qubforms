import * as React from "react";
import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import {
  Copy,
  LayoutGrid,
  List,
  MoreHorizontal,
  Plus,
  Trash2,
} from "lucide-react";
import type { FormSummaryDto } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { AppShell } from "@/components/app/AppShell";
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

export const Route = createFileRoute("/_app/workspaces/$wsSlug")({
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

  if (!session) return null;
  const workspace = session.workspaces.find((w) => w.slug === wsSlug);

  const createForm = useCreateForm(workspace?.id ?? "");
  const duplicateForm = useDuplicateForm(workspace?.id ?? "");
  const deleteForm = useDeleteForm(workspace?.id ?? "");
  const { data: forms, isLoading } = useForms(workspace?.id ?? "");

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
    <AppShell session={session} activeWorkspaceSlug={wsSlug}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-ink">{workspace.name}</h1>
        <Button variant="brand" onClick={handleCreate} disabled={createForm.isPending}>
          <Plus className="h-4 w-4" /> New form
        </Button>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search forms…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <select
          aria-label="Sort by"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className="h-10 rounded-lg border border-line bg-surface px-2 text-sm"
        >
          <option value="updated">Last updated</option>
          <option value="name">Name</option>
          <option value="responses">Responses</option>
        </select>
        <div className="ml-auto flex rounded-lg border border-line">
          <button
            type="button"
            aria-label="Grid view"
            onClick={() => setView("grid")}
            className={`p-2 ${view === "grid" ? "text-brand" : "text-muted"}`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="List view"
            onClick={() => setView("list")}
            className={`p-2 ${view === "list" ? "text-brand" : "text-muted"}`}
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
              ? "mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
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
        description="This permanently deletes the form and all its responses. This can't be undone."
        confirmLabel="Delete form"
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) deleteForm.mutate(toDelete.id);
          setToDelete(null);
        }}
      />
    </AppShell>
  );
}

function EmptyState({ onCreate, hasForms }: { onCreate: () => void; hasForms: boolean }) {
  return (
    <div className="mt-10 rounded-card border border-dashed border-line bg-surface/60 p-12 text-center">
      <h2 className="text-lg font-semibold text-ink">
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
      className={`group relative rounded-card border border-line bg-surface p-4 shadow-sm transition-shadow hover:shadow-md ${
        view === "list" ? "flex items-center justify-between" : ""
      }`}
    >
      <button type="button" onClick={onOpen} className="block text-left">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-ink">{form.title}</h3>
          {form.hasUnpublishedChanges ? (
            <span className="h-2 w-2 rounded-full bg-amber-500" title="Unpublished changes" />
          ) : null}
        </div>
        <div className="mt-2 flex items-center gap-3 text-xs text-muted">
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
            <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
            <div className="absolute right-0 z-20 mt-1 w-40 rounded-lg border border-line bg-surface py-1 shadow-lg">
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
