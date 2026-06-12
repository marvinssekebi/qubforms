import type { SummaryData, SummaryFieldDto } from "@qub/shared";
import { Spinner } from "@/components/ui/spinner";
import { useSummary } from "./hooks";

export function SummaryView({ formId }: { formId: string }) {
  const { data, isLoading } = useSummary(formId);

  if (isLoading || !data) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (data.totalCompleted === 0) {
    return (
      <div className="rounded-card border border-dashed border-line bg-surface/60 p-12 text-center">
        <h2 className="text-lg font-semibold text-ink">No responses yet</h2>
        <p className="mt-1 text-sm text-muted">Share your form to start collecting answers.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">{data.totalCompleted} completed responses</p>
      {data.fields.map((field) => (
        <FieldCard key={field.fieldRef} field={field} />
      ))}
    </div>
  );
}

function FieldCard({ field }: { field: SummaryFieldDto }) {
  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h3 className="font-semibold text-ink">{field.title}</h3>
        <span className="shrink-0 text-xs text-muted">{field.answered} answered</span>
      </div>
      <FieldData data={field.data} />
    </section>
  );
}

function FieldData({ data }: { data: SummaryData }) {
  switch (data.kind) {
    case "choice": {
      const total = data.options.reduce((a, o) => a + o.count, 0) || 1;
      return (
        <BarList items={data.options.map((o) => ({ label: o.label, count: o.count, total }))} />
      );
    }
    case "boolean": {
      const total = data.yes + data.no || 1;
      return (
        <BarList
          items={[
            { label: "Yes", count: data.yes, total },
            { label: "No", count: data.no, total },
          ]}
        />
      );
    }
    case "scale":
      return (
        <div className="space-y-3">
          <Average value={data.average} suffix={`/ ${data.max}`} />
          <BarList
            items={data.distribution.map((d) => ({
              label: String(d.value),
              count: d.count,
              total: Math.max(...data.distribution.map((x) => x.count), 1),
            }))}
          />
        </div>
      );
    case "nps":
      return (
        <div className="space-y-3">
          <div className="flex items-end gap-4">
            <Average value={data.score} label="NPS" />
            <div className="flex gap-3 pb-1 text-xs text-muted">
              <span className="text-green-600">{data.promoters} promoters</span>
              <span>{data.passives} passives</span>
              <span className="text-red-600">{data.detractors} detractors</span>
            </div>
          </div>
          <BarList
            items={data.distribution.map((d) => ({
              label: String(d.value),
              count: d.count,
              total: Math.max(...data.distribution.map((x) => x.count), 1),
            }))}
          />
        </div>
      );
    case "ranking":
      return (
        <ol className="space-y-1.5">
          {data.items.map((item, i) => (
            <li key={item.label} className="flex items-center justify-between text-sm">
              <span className="text-ink">
                <span className="mr-2 text-muted">{i + 1}.</span>
                {item.label}
              </span>
              <span className="text-xs text-muted">avg {item.averageRank}</span>
            </li>
          ))}
        </ol>
      );
    case "matrix":
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-1 pr-3" />
                {data.rows[0]?.columns.map((c) => (
                  <th key={c.label} className="px-2 py-1 text-center font-medium">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.label} className="border-t border-line">
                  <td className="py-1.5 pr-3 font-medium text-ink">{row.label}</td>
                  {row.columns.map((c) => (
                    <td key={c.label} className="px-2 py-1.5 text-center text-ink">
                      {c.count}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "file":
      return data.files.length === 0 ? (
        <Empty />
      ) : (
        <ul className="space-y-1.5">
          {data.files.map((f, i) => (
            <li key={i}>
              <a
                href={f.fileUrl}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-brand hover:underline"
              >
                {f.fileName}
              </a>
            </li>
          ))}
        </ul>
      );
    case "text":
      return data.samples.length === 0 ? (
        <Empty />
      ) : (
        <ul className="max-h-72 space-y-1.5 overflow-y-auto">
          {data.samples.map((s, i) => (
            <li key={i} className="rounded-md bg-canvas px-3 py-2 text-sm text-ink">
              {s}
            </li>
          ))}
        </ul>
      );
    case "stat":
      return (
        <div className="flex flex-wrap gap-6">
          <Average value={data.average} label="Average" />
          <Average value={data.min} label="Min" />
          <Average value={data.max} label="Max" />
          <Average value={data.sum} label="Sum" />
          <Average value={data.count} label="Responses" />
        </div>
      );
    case "none":
      return <Empty />;
  }
}

function BarList({ items }: { items: { label: string; count: number; total: number }[] }) {
  return (
    <div className="space-y-2">
      {items.map((item, i) => {
        const pct = item.total > 0 ? Math.round((item.count / item.total) * 100) : 0;
        return (
          <div key={i} className="flex items-center gap-3">
            <span className="w-40 shrink-0 truncate text-sm text-ink" title={item.label}>
              {item.label}
            </span>
            <div className="h-5 flex-1 overflow-hidden rounded bg-canvas">
              <div className="h-full rounded bg-brand" style={{ width: `${Math.max(pct, 2)}%` }} />
            </div>
            <span className="w-16 shrink-0 text-right text-xs text-muted">
              {item.count} · {pct}%
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Average({ value, suffix, label }: { value: number; suffix?: string; label?: string }) {
  return (
    <div>
      {label ? <span className="mr-2 text-xs uppercase tracking-wide text-muted">{label}</span> : null}
      <span className="text-3xl font-bold tracking-tight text-ink">{value}</span>
      {suffix ? <span className="ml-1 text-sm text-muted">{suffix}</span> : null}
    </div>
  );
}

function Empty() {
  return <p className="text-sm text-muted">No data.</p>;
}
