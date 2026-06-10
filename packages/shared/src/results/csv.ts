import type { AnswerValue } from "../domain";
import { answerToText } from "../logic/recall";

/**
 * CSV serialization (spec §5.1 "CSV serializer", §4.7 export). One cell per
 * answer using the same human-readable projection as recall, RFC-4180 quoted.
 */

/** Quote a single CSV cell if it contains a comma, quote, or newline. */
export function csvCell(raw: string): string {
  if (raw === "") return "";
  if (/[",\r\n]/.test(raw)) return `"${raw.replace(/"/g, '""')}"`;
  return raw;
}

/** Render an answer value as a CSV cell string. */
export function answerToCsvCell(value: AnswerValue | null | undefined): string {
  return csvCell(answerToText(value));
}

/** Join a row of already-stringified values into a CSV line. */
export function csvRow(cells: string[]): string {
  return cells.map(csvCell).join(",");
}
