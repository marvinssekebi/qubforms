import * as React from "react";
import { Download, Trash2 } from "lucide-react";
import {
  answerToText,
  type FormDetailDto,
  type ResponseRowDto,
  type ResponsesQuery,
} from "@qub/shared";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "sonner";
import { resultsApi } from "./api";
import { useDeleteResponse, useResponses, useResultsLive } from "./hooks";
import { ResponseDrawer } from "./ResponseDrawer";

export function ResponsesView({ form }: { form: FormDetailDto }) {
  const [status, setStatus] = React.useState<ResponsesQuery["status"]>("all");
  // Stable filters object so the live-socket effect and query key don't churn.
  const filters = React.useMemo(() => ({ status }), [status]);

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useResponses(
    form.id,
    filters,
  );
  useResultsLive(form.id, filters);
  const deleteResponse = useDeleteResponse(form.id, filters);

  const [selected, setSelected] = React.useState<ResponseRowDto | null>(null);
  const [toDelete, setToDelete] = React.useState<ResponseRowDto | null>(null);
  const [exporting, setExporting] = React.useState(false);

  const rows = data?.pages.flatMap((p) => p.rows) ?? [];
  const total = data?.pages[0]?.total ?? 0;

  async function exportCsv() {
    setExporting(true);
    try {
      await resultsApi.downloadCsv(form.id, form.title);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setExporting(false);
    }
  }

  function confirmDelete() {
    if (!toDelete) return;
    deleteResponse.mutate(toDelete.id);
    if (selected?.id === toDelete.id) setSelected(null);
    setToDelete(null);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value as ResponsesQuery["status"])}
          className="h-9 rounded-lg border border-line bg-surface px-2 text-sm"
        >
          <option value="all">All responses</option>
          <option value="completed">Completed</option>
          <option value="partial">Partial</option>
        </select>
        <span className="text-sm text-muted">{total} total</span>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto"
          onClick={exportCsv}
          disabled={exporting || total === 0}
        >
          <Download className="h-4 w-4" /> {exporting ? "Exporting…" : "Export CSV"}
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-card border border-dashed border-line bg-surface/60 p-12 text-center">
          <h2 className="text-lg font-semibold text-ink">No responses yet</h2>
          <p className="mt-1 text-sm text-muted">They'll appear here live as people submit.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-canvas text-left text-xs text-muted">
              <tr>
                <th className="whitespace-nowrap px-3 py-2 font-medium">Submitted</th>
                <th className="px-3 py-2 font-medium">Status</th>
                {form.fields.map((f) => (
                  <th key={f.ref} className="max-w-[200px] truncate px-3 py-2 font-medium" title={f.title}>
                    {f.title || f.type}
                  </th>
                ))}
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => setSelected(row)}
                  className="cursor-pointer border-t border-line hover:bg-canvas"
                >
                  <td className="whitespace-nowrap px-3 py-2 text-muted">
                    {row.submittedAt
                      ? new Date(row.submittedAt).toLocaleDateString()
                      : new Date(row.startedAt).toLocaleDateString()}
                  </td>
                  <td className="px-3 py-2">
                    <StatusPill status={row.status} />
                  </td>
                  {form.fields.map((f) => (
                    <td key={f.ref} className="max-w-[200px] truncate px-3 py-2 text-ink">
                      {row.answers[f.ref] != null ? answerToText(row.answers[f.ref]) : ""}
                    </td>
                  ))}
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      aria-label="Delete response"
                      onClick={(e) => {
                        e.stopPropagation();
                        setToDelete(row);
                      }}
                      className="rounded p-1 text-muted hover:bg-surface hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {hasNextPage ? (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? "Loading…" : "Load more"}
          </Button>
        </div>
      ) : null}

      {selected ? (
        <ResponseDrawer
          row={selected}
          fields={form.fields}
          onClose={() => setSelected(null)}
          onDelete={() => setToDelete(selected)}
        />
      ) : null}

      <ConfirmDialog
        open={!!toDelete}
        destructive
        title="Delete this response?"
        description="This permanently removes the response and its answers."
        confirmLabel="Delete"
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function StatusPill({ status }: { status: "partial" | "completed" }) {
  return status === "completed" ? (
    <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
      Completed
    </span>
  ) : (
    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
      Partial
    </span>
  );
}
