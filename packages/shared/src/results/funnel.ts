import type { FieldType } from "../constants";
import { FIELD_REGISTRY } from "../fields/registry";
import type { FunnelStep } from "./types";

export interface FunnelFieldInput {
  ref: string;
  title: string;
  type: FieldType;
}

/**
 * Build the drop-off funnel from canonical-ordered fields plus reach/answer
 * counts keyed by field ref. Non-answer fields (statement, question_group) are
 * excluded. Logic-skipped questions naturally show low `reached` because reach
 * is recorded path-aware, so they never masquerade as drop-off.
 */
export function buildFunnel(
  fields: FunnelFieldInput[],
  reachedByRef: Map<string, number>,
  answeredByRef: Map<string, number>,
): FunnelStep[] {
  return fields
    .filter((f) => FIELD_REGISTRY[f.type].collectsAnswer)
    .map((f) => {
      const reached = reachedByRef.get(f.ref) ?? 0;
      const answered = answeredByRef.get(f.ref) ?? 0;
      const dropOff = Math.max(reached - answered, 0);
      return {
        fieldRef: f.ref,
        title: f.title || FIELD_REGISTRY[f.type].label,
        type: f.type,
        reached,
        answered,
        dropOff,
        dropOffRate: reached > 0 ? Math.round((dropOff / reached) * 100) : 0,
      };
    });
}
