import * as React from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Eye, Play, CheckCircle2, Percent, Clock } from "lucide-react";
import type { InsightsDto } from "@qub/shared";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/cn";
import { useInsights } from "./hooks";

export function InsightsView({ formId }: { formId: string }) {
  const { data, isLoading } = useInsights(formId);

  if (isLoading || !data) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard icon={<Eye className="h-4 w-4" />} label="Views" value={data.views} />
        <StatCard icon={<Play className="h-4 w-4" />} label="Starts" value={data.starts} />
        <StatCard icon={<CheckCircle2 className="h-4 w-4" />} label="Submissions" value={data.submissions} />
        <StatCard icon={<Percent className="h-4 w-4" />} label="Completion" value={`${data.completionRate}%`} />
        <StatCard icon={<Clock className="h-4 w-4" />} label="Avg. time" value={formatDuration(data.avgDurationSeconds)} />
      </div>

      <Section title="Submissions over time">
        {data.timeSeries.length === 0 ? (
          <Empty>No submissions yet.</Empty>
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

      <Section title="Question drop-off">
        {data.funnel.length === 0 ? (
          <Empty>Add questions to see the funnel.</Empty>
        ) : (
          <Funnel steps={data.funnel} />
        )}
      </Section>
    </div>
  );
}

function Funnel({ steps }: { steps: InsightsDto["funnel"] }) {
  const maxReached = Math.max(...steps.map((s) => s.reached), 1);
  const worstRef = steps.reduce(
    (acc, s) => (s.dropOff > acc.drop ? { ref: s.fieldRef, drop: s.dropOff } : acc),
    { ref: "", drop: 0 },
  ).ref;

  return (
    <div className="space-y-3">
      {steps.map((step, i) => {
        const trackPct = Math.round((step.reached / maxReached) * 100);
        const answeredPct =
          step.reached > 0 ? Math.min(Math.round((step.answered / step.reached) * 100), 100) : 0;
        const isWorst = step.fieldRef === worstRef && step.dropOff > 0;
        return (
          <div key={step.fieldRef} className="flex items-center gap-3">
            <span className="w-6 shrink-0 text-right text-xs text-muted">{i + 1}</span>
            <span className="w-48 shrink-0 truncate text-sm text-ink" title={step.title}>
              {step.title}
            </span>
            <div className="h-6 flex-1 overflow-hidden rounded bg-canvas">
              {/* faint track = reached; filled portion = answered */}
              <div
                className="h-full rounded bg-brand/20"
                style={{ width: `${Math.max(trackPct, 2)}%` }}
              >
                {step.answered > 0 ? (
                  <div
                    className="flex h-full items-center justify-end rounded bg-brand px-2 text-xs font-medium text-brand-fg"
                    style={{ width: `${Math.max(answeredPct, 4)}%` }}
                  >
                    {step.answered}
                  </div>
                ) : null}
              </div>
            </div>
            <span
              className={cn(
                "w-20 shrink-0 text-right text-xs",
                isWorst ? "font-semibold text-amber-600" : "text-muted",
              )}
              title={`${step.dropOff} of ${step.reached} reached dropped off`}
            >
              {step.dropOffRate}% drop
            </span>
          </div>
        );
      })}
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
        {icon}
        {label}
      </div>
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

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-center text-sm text-muted">{children}</p>;
}

function formatDuration(seconds: number): string {
  if (!seconds) return "0s";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}
