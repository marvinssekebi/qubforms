import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Eye, Play, CheckCircle2, Percent, Clock } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { useWorkspaceInsights } from "@/features/insights/hooks";
import { Spinner } from "@/components/ui/spinner";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/insights")({
  component: InsightsPage,
});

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
  const { data, isLoading } = useWorkspaceInsights(wsId);

  if (!session) return null;

  return (
    <>
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-ink">Insights</h1>
      {isLoading || !data ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <StatCard icon={<Eye className="h-4 w-4" />} label="Views" value={data.totals.views} />
            <StatCard icon={<Play className="h-4 w-4" />} label="Starts" value={data.totals.starts} />
            <StatCard icon={<CheckCircle2 className="h-4 w-4" />} label="Submissions" value={data.totals.submissions} />
            <StatCard icon={<Percent className="h-4 w-4" />} label="Completion" value={`${data.totals.completionRate}%`} />
            <StatCard icon={<Clock className="h-4 w-4" />} label="Avg. time" value={formatDuration(data.totals.avgDurationSeconds)} />
          </div>

          <Section title="Submissions over time">
            {data.timeSeries.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No submissions yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={data.timeSeries} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line, #e5e7eb)" />
                  <XAxis dataKey="date" fontSize={12} tickLine={false} />
                  <YAxis allowDecimals={false} fontSize={12} tickLine={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="submissions" stroke="#6246ea" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Section>

          <Section title="Top forms">
            {data.topForms.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No forms yet.</p>
            ) : (
              <div className="divide-y divide-line">
                {data.topForms.map((f) => (
                  <div key={f.id} className="flex items-center gap-3 py-2.5">
                    <Link
                      to="/form/$formId/results"
                      params={{ formId: f.id }}
                      search={{ view: "insights" }}
                      className="min-w-0 flex-1 truncate text-sm font-medium text-ink hover:text-brand hover:underline"
                    >
                      {f.title}
                    </Link>
                    <span className="text-sm text-muted">{f.responses} responses</span>
                    <span className="w-16 text-right text-sm text-muted">{f.completionRate}%</span>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </div>
      )}
    </>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted">{icon}{label}</div>
      <div className="mt-2 text-2xl font-bold tracking-tight text-ink">{value}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}
