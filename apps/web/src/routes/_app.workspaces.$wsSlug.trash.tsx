import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw, Trash2 } from "lucide-react";
import type { TrashedFormDto } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { useTrashedForms, useRestoreForm, usePurgeForm, useEmptyTrash } from "@/features/forms/hooks";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/trash")({
  component: TrashPage,
});

function daysLeft(expiresAt: string): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 86_400_000));
}

function TrashPage() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();
  const wsId = session?.workspaces.find((w) => w.slug === wsSlug)?.id ?? "";
  const { data: forms, isLoading } = useTrashedForms(wsId);
  const restore = useRestoreForm(wsId);
  const purge = usePurgeForm(wsId);
  const emptyTrash = useEmptyTrash(wsId);

  const [toPurge, setToPurge] = React.useState<TrashedFormDto | null>(null);
  const [confirmEmpty, setConfirmEmpty] = React.useState(false);

  if (!session) return null;

  const list = forms ?? [];

  return (
    <>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Trash</h1>
          <p className="mt-2 text-sm text-muted">Deleted forms are kept for 30 days, then permanently removed.</p>
        </div>
        {list.length > 0 ? (
          <Button variant="outline" size="sm" className="text-red-600" onClick={() => setConfirmEmpty(true)}>
            Empty trash
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : list.length === 0 ? (
        <p className="rounded-card border border-dashed border-line bg-surface/70 px-5 py-12 text-center text-sm text-muted">
          Trash is empty.
        </p>
      ) : (
        <div className="divide-y divide-line rounded-card border border-line bg-surface">
          {list.map((f) => (
            <div key={f.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{f.title}</p>
                <p className="text-xs text-muted">Auto-deletes in {daysLeft(f.expiresAt)} days</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => restore.mutate(f.id)} disabled={restore.isPending}>
                <RotateCcw className="h-4 w-4" /> Restore
              </Button>
              <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setToPurge(f)}>
                <Trash2 className="h-4 w-4" /> Delete forever
              </Button>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!toPurge}
        destructive
        title={`Permanently delete "${toPurge?.title}"?`}
        description="This permanently deletes the form and all its responses. This cannot be undone."
        confirmLabel="Delete forever"
        onCancel={() => setToPurge(null)}
        onConfirm={() => {
          if (toPurge) purge.mutate(toPurge.id);
          setToPurge(null);
        }}
      />

      <ConfirmDialog
        open={confirmEmpty}
        destructive
        title="Empty the trash?"
        description="This permanently deletes every form in the trash and all their responses. This cannot be undone."
        confirmLabel="Empty trash"
        onCancel={() => setConfirmEmpty(false)}
        onConfirm={() => {
          emptyTrash.mutate();
          setConfirmEmpty(false);
        }}
      />
    </>
  );
}
