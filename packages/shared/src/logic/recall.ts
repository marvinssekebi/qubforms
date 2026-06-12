import type { AnswerValue } from "../domain";
import type { VariableValues } from "./engine";

/**
 * Recall / piping (spec §5.2). Question titles and descriptions may embed
 * `@<ref>` mentions (inserted by the builder's @-menu) or `{{<ref>}}` tokens
 * that render the respondent's earlier answer or a variable's current value —
 * e.g. "Nice to meet you, @name42!". Unanswered references render as empty.
 */

/** Human-readable rendering of an answer value (for recall + summaries). */
export function answerToText(value: AnswerValue | null | undefined): string {
  if (value == null) return "";
  if ("text" in value) return value.text;
  if ("email" in value) return value.email;
  if ("url" in value) return value.url;
  if ("phone" in value) return value.phone;
  if ("number" in value) return String(value.number);
  if ("boolean" in value) return value.boolean ? "Yes" : "No";
  if ("date" in value) return value.date;
  if ("choices" in value) {
    const labels = [...value.choices.labels];
    if (value.choices.other) labels.push(value.choices.other);
    return labels.join(", ");
  }
  if ("ranking" in value) return value.ranking.join(", ");
  if ("matrix" in value) return Object.values(value.matrix).join(", ");
  if ("fileUrl" in value) return value.fileName;
  if ("time" in value) return value.time;
  if ("address" in value) {
    const a = value.address;
    const parts = [a.line1, a.line2, a.city, `${a.state} ${a.postalCode}`.trim(), a.country]
      .map((s) => (s ?? "").trim())
      .filter(Boolean);
    return parts.join(", ");
  }
  return "";
}

/** A `ref/variable name → display string` lookup for substitution. */
export type RecallValues = Record<string, string>;

/** Build the recall lookup from the current answers and variable state. */
export function buildRecallValues(
  answers: Map<string, AnswerValue>,
  variables: VariableValues,
): RecallValues {
  const values: RecallValues = {};
  for (const [ref, value] of answers) values[ref] = answerToText(value);
  for (const [name, v] of Object.entries(variables)) values[name] = String(v);
  return values;
}

// Matches `@ref` and `{{ ref }}` where ref is a field ref or variable name.
const RECALL_RE = /@([a-zA-Z0-9_]+)|\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

/** Replace recall tokens in `text` with values; unknown/empty tokens vanish. */
export function resolveRecall(text: string, values: RecallValues): string {
  if (!text || (!text.includes("@") && !text.includes("{{"))) return text;
  return text.replace(RECALL_RE, (_match, at, braced) => {
    const token = (at ?? braced) as string;
    return values[token] ?? "";
  });
}
