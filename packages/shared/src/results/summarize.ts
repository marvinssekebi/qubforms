import { CURRENCIES, type FieldType } from "../constants";
import type { AnswerValue, FieldProperties } from "../domain";
import { answerToText } from "../logic/recall";
import type { SummaryData } from "./types";

/**
 * Per-type summary aggregators (spec §5.1 "summary aggregator contract").
 * Pure: given a field's type/properties and the list of (answered) values, it
 * produces the chart-ready aggregate the Summary view renders.
 */

const TEXT_SAMPLE_LIMIT = 200;

export function summarizeField(
  type: FieldType,
  properties: FieldProperties,
  values: AnswerValue[],
): SummaryData {
  switch (type) {
    case "multiple_choice":
    case "picture_choice":
    case "dropdown":
      return summarizeChoice(properties, values);
    case "yes_no":
    case "legal":
      return summarizeBoolean(values);
    case "rating":
    case "opinion_scale":
      return summarizeScale(type, properties, values);
    case "nps":
      return summarizeNps(values);
    case "ranking":
      return summarizeRanking(properties, values);
    case "matrix":
      return summarizeMatrix(properties, values);
    case "file_upload":
    case "signature":
      return summarizeFile(values);
    case "slider":
      return summarizeStat(values);
    case "currency": {
      const symbol = CURRENCIES.find((c) => c.code === properties.currency)?.symbol;
      return summarizeStat(values, symbol);
    }
    case "statement":
    case "question_group":
      return { kind: "none" };
    default:
      return summarizeText(values);
  }
}

function summarizeChoice(properties: FieldProperties, values: AnswerValue[]): SummaryData {
  const counts = new Map<string, number>();
  // Seed known choices so zero-count options still render in property order.
  for (const c of properties.choices ?? []) counts.set(c.label, 0);
  for (const v of values) {
    if (!("choices" in v)) continue;
    for (const label of v.choices.labels) counts.set(label, (counts.get(label) ?? 0) + 1);
    if (v.choices.other) counts.set(`Other: ${v.choices.other}`, (counts.get(`Other: ${v.choices.other}`) ?? 0) + 1);
  }
  return { kind: "choice", options: [...counts].map(([label, count]) => ({ label, count })) };
}

function summarizeBoolean(values: AnswerValue[]): SummaryData {
  let yes = 0;
  let no = 0;
  for (const v of values) {
    if (!("boolean" in v)) continue;
    if (v.boolean) yes++;
    else no++;
  }
  return { kind: "boolean", yes, no };
}

function summarizeScale(
  type: FieldType,
  properties: FieldProperties,
  values: AnswerValue[],
): SummaryData {
  const nums = values.filter((v): v is { number: number } => "number" in v).map((v) => v.number);
  const steps = properties.steps ?? (type === "rating" ? 5 : 11);
  const min = type === "opinion_scale" && !properties.startAtOne ? 0 : 1;
  const max = type === "opinion_scale" ? (properties.startAtOne ? steps : steps - 1) : steps;
  const average = nums.length ? round(nums.reduce((a, b) => a + b, 0) / nums.length) : 0;
  const distribution: { value: number; count: number }[] = [];
  for (let value = min; value <= max; value++) {
    distribution.push({ value, count: nums.filter((n) => n === value).length });
  }
  return { kind: "scale", average, min, max, distribution };
}

function summarizeNps(values: AnswerValue[]): SummaryData {
  const nums = values.filter((v): v is { number: number } => "number" in v).map((v) => v.number);
  const total = nums.length || 1;
  const promoters = nums.filter((n) => n >= 9).length;
  const passives = nums.filter((n) => n >= 7 && n <= 8).length;
  const detractors = nums.filter((n) => n <= 6).length;
  const score = Math.round((promoters / total) * 100 - (detractors / total) * 100);
  const distribution: { value: number; count: number }[] = [];
  for (let value = 0; value <= 10; value++) {
    distribution.push({ value, count: nums.filter((n) => n === value).length });
  }
  return { kind: "nps", score, promoters, passives, detractors, distribution };
}

function summarizeRanking(properties: FieldProperties, values: AnswerValue[]): SummaryData {
  const sum = new Map<string, { total: number; n: number }>();
  for (const c of properties.choices ?? []) sum.set(c.label, { total: 0, n: 0 });
  for (const v of values) {
    if (!("ranking" in v)) continue;
    v.ranking.forEach((label, i) => {
      const entry = sum.get(label) ?? { total: 0, n: 0 };
      entry.total += i + 1;
      entry.n += 1;
      sum.set(label, entry);
    });
  }
  const items = [...sum]
    .map(([label, { total, n }]) => ({ label, averageRank: n ? round(total / n) : 0 }))
    .sort((a, b) => a.averageRank - b.averageRank);
  return { kind: "ranking", items };
}

function summarizeMatrix(properties: FieldProperties, values: AnswerValue[]): SummaryData {
  const rowDefs = properties.rows ?? [];
  const colDefs = properties.columns ?? [];
  const rows = rowDefs.map((row) => {
    const columns = colDefs.map((col) => {
      let count = 0;
      for (const v of values) {
        if ("matrix" in v && v.matrix[row.id] === col.id) count++;
      }
      return { label: col.label, count };
    });
    return { label: row.label, columns };
  });
  return { kind: "matrix", rows };
}

function summarizeFile(values: AnswerValue[]): SummaryData {
  const files = values
    .filter((v): v is { fileUrl: string; fileName: string; sizeBytes: number } => "fileUrl" in v)
    .map((v) => ({ fileName: v.fileName, fileUrl: v.fileUrl }));
  return { kind: "file", files };
}

function summarizeStat(values: AnswerValue[], symbol?: string): SummaryData {
  const nums = values.filter((v): v is { number: number } => "number" in v).map((v) => v.number);
  const count = nums.length;
  const sum = nums.reduce((a, b) => a + b, 0);
  return {
    kind: "stat",
    average: count ? round(sum / count) : 0,
    min: count ? Math.min(...nums) : 0,
    max: count ? Math.max(...nums) : 0,
    sum: round(sum),
    count,
    symbol,
  };
}

function summarizeText(values: AnswerValue[]): SummaryData {
  const samples = values
    .map(answerToText)
    .filter((t) => t.trim() !== "")
    .slice(0, TEXT_SAMPLE_LIMIT);
  return { kind: "text", samples };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
