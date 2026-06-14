import type { InsightsPeriod } from "@qub/shared";

const DAYS: Record<Exclude<InsightsPeriod, "all">, number> = { "7d": 7, "30d": 30, "90d": 90 };
const DAY_MS = 24 * 60 * 60 * 1000;

export interface InsightsWindow {
  from: Date;
  prevFrom: Date;
  prevTo: Date;
}

/** Current + previous comparison windows for a period; null for all-time. */
export function insightsWindow(period: InsightsPeriod, now: Date = new Date()): InsightsWindow | null {
  if (period === "all") return null;
  const n = DAYS[period];
  const from = new Date(now.getTime() - n * DAY_MS);
  return { from, prevFrom: new Date(now.getTime() - 2 * n * DAY_MS), prevTo: from };
}

/** Percentage change vs the previous window; null when there's no baseline. */
export function deltaPct(curr: number, prev: number): number | null {
  if (prev <= 0) return null;
  return Math.round(((curr - prev) / prev) * 100);
}

/** Human-friendly traffic source: host for URLs, "Direct" for empty. */
export function normalizeSource(referer: string | null | undefined): string {
  if (!referer || !referer.trim()) return "Direct";
  try {
    return new URL(referer).hostname.replace(/^www\./, "");
  } catch {
    return referer;
  }
}
