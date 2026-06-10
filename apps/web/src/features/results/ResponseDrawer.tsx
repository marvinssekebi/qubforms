import { X, Trash2 } from "lucide-react";
import { answerToText, type FieldDto, type ResponseRowDto } from "@qub/shared";
import { Button } from "@/components/ui/button";

/** Slide-over showing a single response's full answers + metadata (spec §4.7). */
export function ResponseDrawer({
  row,
  fields,
  onClose,
  onDelete,
}: {
  row: ResponseRowDto;
  fields: FieldDto[];
  onClose: () => void;
  onDelete: () => void;
}) {
  const hiddenEntries = Object.entries(row.hiddenFieldValues);
  const variableEntries = Object.entries(row.variableValues);

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-surface shadow-xl">
        <header className="flex items-center justify-between border-b border-line px-5 py-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">Response</h2>
            <p className="text-xs text-muted">
              {row.status === "completed" && row.submittedAt
                ? new Date(row.submittedAt).toLocaleString()
                : "Partial response"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-muted hover:bg-canvas hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5">
          <dl className="space-y-4">
            {fields.map((f) => {
              const value = row.answers[f.ref];
              return (
                <div key={f.ref}>
                  <dt className="text-xs font-medium text-muted">{f.title || f.type}</dt>
                  <dd className="mt-0.5 whitespace-pre-wrap text-sm text-ink">
                    {value != null ? answerToText(value) : <span className="text-muted">—</span>}
                  </dd>
                </div>
              );
            })}
          </dl>

          {variableEntries.length > 0 ? (
            <MetaBlock title="Variables" entries={variableEntries.map(([k, v]) => [k, String(v)])} />
          ) : null}
          {hiddenEntries.length > 0 ? (
            <MetaBlock title="Hidden fields" entries={hiddenEntries} />
          ) : null}
          {row.durationSeconds != null ? (
            <MetaBlock title="Meta" entries={[["Duration", `${row.durationSeconds}s`]]} />
          ) : null}
        </div>

        <footer className="border-t border-line p-4">
          <Button variant="outline" size="sm" className="text-red-600" onClick={onDelete}>
            <Trash2 className="h-4 w-4" /> Delete response
          </Button>
        </footer>
      </aside>
    </div>
  );
}

function MetaBlock({ title, entries }: { title: string; entries: [string, string][] }) {
  return (
    <div className="mt-6 border-t border-line pt-4">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{title}</h3>
      <dl className="space-y-1.5">
        {entries.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 text-sm">
            <dt className="text-muted">{k}</dt>
            <dd className="truncate font-mono text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
