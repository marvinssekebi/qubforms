import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Area, AreaChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CircleOff,
  Clock,
  Eye,
  MousePointerClick,
  Percent,
  Play,
} from "lucide-react";
import type { InsightsPeriod, MetricWithDelta } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { useWorkspaceInsights } from "@/features/insights/hooks";
import { Spinner } from "@/components/ui/spinner";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/insights")({
  component: InsightsPage,
});

const PERIODS: { value: InsightsPeriod; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All time" },
];
// Brand teal palette for the device donut.
const DEVICE_COLORS = ["#007782", "#27a0a7", "#a8dddd", "#d2eeee"];

function formatDuration(seconds: number): string {
  if (!seconds) return "0s";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function InsightsPage() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();
  const wsId = session?.workspaces.find((w) => w.slug === wsSlug)?.id ?? "";
  const [period, setPeriod] = React.useState<InsightsPeriod>("30d");
  const { data, isLoading } = useWorkspaceInsights(wsId, period);

  if (!session) return null;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Insights</h1>
        <div className="inline-flex rounded-xl border border-line bg-surface p-1">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              data-testid={`period-${p.value}`}
              onClick={() => setPeriod(p.value)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                period === p.value ? "bg-ink text-white" : "text-muted hover:text-ink"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading || !data ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
            <KpiCard icon={<Eye className="h-4 w-4" />} label="Views" metric={data.totals.views} />
            <KpiCard icon={<Play className="h-4 w-4" />} label="Starts" metric={data.totals.starts} />
            <KpiCard icon={<CheckCircle2 className="h-4 w-4" />} label="Submissions" metric={data.totals.submissions} />
            <KpiCard
              icon={<MousePointerClick className="h-4 w-4" />}
              label="Start rate"
              metric={data.totals.startRate}
              suffix="%"
            />
            <KpiCard icon={<Percent className="h-4 w-4" />} label="Completion" metric={data.totals.completionRate} suffix="%" />
            <KpiCard
              icon={<CircleOff className="h-4 w-4" />}
              label="Abandonment"
              metric={data.totals.abandonmentRate}
              suffix="%"
              inverseTrend
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Conversion funnel" className="lg:col-span-2">
              <Funnel funnel={data.funnel} />
              <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                <Clock className="h-3.5 w-3.5" /> Avg. completion time {formatDuration(data.totals.avgDurationSeconds)}
              </p>
            </Card>
            <Card title="By device">
              {data.devices.length === 0 ? (
                <Empty>No device data yet.</Empty>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={data.devices} dataKey="count" nameKey="device" innerRadius={45} outerRadius={70} paddingAngle={2}>
                      {data.devices.map((_, i) => <Cell key={i} fill={DEVICE_COLORS[i % DEVICE_COLORS.length]} />)}
                    </Pie>
                    <Legend />
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </Card>
          </div>

          <Card title="Traffic and conversions over time">
            {data.timeSeries.length === 0 ? (
              <Empty>No activity in this period.</Empty>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={data.timeSeries} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                  <defs>
                    <linearGradient id="vw" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#007782" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#007782" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="sb" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#16a34a" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#16a34a" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="st" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#f59e0b" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line, #e5e7eb)" />
                  <XAxis dataKey="date" fontSize={12} tickLine={false} />
                  <YAxis allowDecimals={false} fontSize={12} tickLine={false} />
                  <Tooltip />
                  <Legend />
                  <Area type="monotone" dataKey="views" stroke="#007782" strokeWidth={2} fill="url(#vw)" />
                  <Area type="monotone" dataKey="starts" stroke="#f59e0b" strokeWidth={2} fill="url(#st)" />
                  <Area type="monotone" dataKey="submissions" stroke="#16a34a" strokeWidth={2} fill="url(#sb)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Top forms">
              {data.topForms.length === 0 ? (
                <Empty>No form activity yet.</Empty>
              ) : (
                <div className="space-y-3">
                  {data.topForms.map((f) => (
                    <div key={f.id}>
                      <div className="mb-1 flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between">
                        <Link to="/form/$formId/results" params={{ formId: f.id }} search={{ view: "insights" }}
                          className="min-w-0 flex-1 truncate font-medium text-ink hover:text-brand hover:underline">
                          {f.title}
                        </Link>
                        <span className="shrink-0 text-xs text-muted">
                          {f.views} views · {f.starts} starts · {f.submissions} submissions · {f.completionRate}%
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-canvas">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(f.completionRate, 2)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <Card title="Top sources">
              {data.topSources.length === 0 ? (
                <Empty>No traffic sources yet.</Empty>
              ) : (
                <div className="divide-y divide-line">
                  {data.topSources.map((s) => (
                    <div key={s.source} className="flex items-center justify-between py-2 text-sm">
                      <span className="truncate text-ink">{s.source}</span>
                      <span className="text-muted">{s.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

function KpiCard({
  icon,
  label,
  metric,
  suffix = "",
  inverseTrend = false,
}: {
  icon: React.ReactNode;
  label: string;
  metric: MetricWithDelta;
  suffix?: string;
  inverseTrend?: boolean;
}) {
  const up = metric.deltaPct != null && metric.deltaPct >= 0;
  const positive =
    metric.deltaPct != null && (inverseTrend ? metric.deltaPct <= 0 : metric.deltaPct >= 0);
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted">{icon}{label}</div>
      <div className="mt-2 text-3xl font-bold tracking-tight text-ink">{metric.value}{suffix}</div>
      {metric.deltaPct != null ? (
        <div className={`mt-1 flex items-center gap-0.5 text-xs font-medium ${positive ? "text-green-600" : "text-red-600"}`}>
          {up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
          {Math.abs(metric.deltaPct)}% vs prev
        </div>
      ) : (
        <div className="mt-1 text-xs text-muted">&nbsp;</div>
      )}
    </div>
  );
}

function Funnel({ funnel }: { funnel: { views: number; starts: number; submissions: number } }) {
  const max = Math.max(funnel.views, 1);
  const rows = [
    { label: "Views", value: funnel.views, sub: null as string | null, color: "bg-brand" },
    { label: "Starts", value: funnel.starts, sub: funnel.views > 0 ? `${Math.round((funnel.starts / funnel.views) * 100)}% of views` : null, color: "bg-brand-400" },
    { label: "Submissions", value: funnel.submissions, sub: funnel.starts > 0 ? `${Math.round((funnel.submissions / funnel.starts) * 100)}% of starts` : null, color: "bg-brand-200" },
  ];
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-ink">{r.label}{r.sub ? <span className="ml-2 text-muted">{r.sub}</span> : null}</span>
            <span className="text-muted">{r.value}</span>
          </div>
          <div className="h-5 overflow-hidden rounded-md bg-canvas">
            <div className={`h-full rounded-md ${r.color}`} style={{ width: `${Math.max((r.value / max) * 100, 2)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-card border border-line bg-surface p-5 ${className}`}>
      <h2 className="mb-4 text-sm font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-center text-sm text-muted">{children}</p>;
}
