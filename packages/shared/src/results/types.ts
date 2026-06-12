import type { FieldType } from "../constants";
import type { AnswerValue, ResponseMetadata } from "../domain";

/**
 * Results DTOs (spec §4.7, §5.1). Insights = the funnel/time-series; Summary =
 * per-question aggregates; Responses = the paginated table of raw responses.
 */

/* ------------------------------- Insights ------------------------------- */

export interface InsightPoint {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  submissions: number;
}

export interface FunnelStep {
  fieldRef: string;
  title: string;
  type: FieldType;
  /** Responses (partial + completed) that actually reached this question. */
  reached: number;
  /** Responses (partial + completed) that answered this question. */
  answered: number;
  /** reached − answered: responses that saw this question but abandoned at it. */
  dropOff: number;
  /** dropOff / reached, as a 0–100 percentage. */
  dropOffRate: number;
}

export interface InsightsDto {
  views: number;
  starts: number;
  submissions: number;
  /** completed / starts, as a 0–100 percentage. */
  completionRate: number;
  avgDurationSeconds: number;
  timeSeries: InsightPoint[];
  funnel: FunnelStep[];
}

/* -------------------------------- Summary -------------------------------- */

export type SummaryData =
  | { kind: "choice"; options: { label: string; count: number }[] }
  | { kind: "boolean"; yes: number; no: number }
  | {
      kind: "scale";
      average: number;
      min: number;
      max: number;
      distribution: { value: number; count: number }[];
    }
  | {
      kind: "nps";
      score: number;
      promoters: number;
      passives: number;
      detractors: number;
      distribution: { value: number; count: number }[];
    }
  | { kind: "ranking"; items: { label: string; averageRank: number }[] }
  | {
      kind: "matrix";
      rows: { label: string; columns: { label: string; count: number }[] }[];
    }
  | { kind: "file"; files: { fileName: string; fileUrl: string }[] }
  | { kind: "text"; samples: string[] }
  | { kind: "stat"; average: number; min: number; max: number; sum: number; count: number; symbol?: string }
  | { kind: "none" };

export interface SummaryFieldDto {
  fieldRef: string;
  title: string;
  type: FieldType;
  /** How many completed responses answered this question. */
  answered: number;
  data: SummaryData;
}

export interface SummaryDto {
  totalCompleted: number;
  fields: SummaryFieldDto[];
}

/* ------------------------------- Responses ------------------------------- */

export interface ResponseRowDto {
  id: string;
  status: "partial" | "completed";
  startedAt: string;
  submittedAt: string | null;
  durationSeconds: number | null;
  /** Answers keyed by field ref. */
  answers: Record<string, AnswerValue>;
  hiddenFieldValues: Record<string, string>;
  variableValues: Record<string, number | string>;
  metadata: ResponseMetadata;
}

export interface ResponsesPageDto {
  rows: ResponseRowDto[];
  /** Opaque cursor for the next page, or null when exhausted. */
  nextCursor: string | null;
  /** Total matching the current filter (for the header count). */
  total: number;
}
