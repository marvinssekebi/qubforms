import type { LogicOperator } from "../constants";
import type {
  AnswerValue,
  LogicAction,
  LogicClause,
  LogicConditionGroup,
} from "../domain";
import { byPosition } from "../fields/ordering";

/**
 * The Qub-Forms logic engine (spec §5.2 "logic engine", §8 phase 4).
 *
 * Pure, side-effect-free traversal of a form's questions honoring jump rules
 * and variable arithmetic. The public renderer imports this to navigate as the
 * respondent answers; the API imports the SAME module to authoritatively
 * re-evaluate the ending + final variable state on submit (spec §10 forbids a
 * divergent client/server engine).
 */

/** Minimal field shape the engine needs (a subset of FieldDto). */
export interface FlowField {
  ref: string;
  type: string;
  position: string;
}

/** A logic rule as the engine consumes it. */
export interface FlowRule {
  /** Field this rule is attached to; null = "after all fields" fallback. */
  fieldRef: string | null;
  position: number;
  conditions: LogicConditionGroup;
  actions: LogicAction[];
}

/** A form variable definition (spec §3 form_variables). */
export interface FlowVariable {
  name: string;
  type: "number" | "string";
  defaultValue: string | null;
}

export type VariableValues = Record<string, number | string>;

export interface FlowInput {
  fields: FlowField[];
  rules: FlowRule[];
  variables: FlowVariable[];
  /** Refs of the form's ending screens (jump targets that terminate the flow). */
  endingRefs: string[];
}

export interface FlowResult {
  /** Ordered field refs the respondent traverses (the answered/visited path). */
  path: string[];
  /** Variable state as of *entering* each ref — used by recall/piping. */
  varsAt: Record<string, VariableValues>;
  /** Final variable state after the whole path (incl. fallback rules). */
  variables: VariableValues;
  /** The ending screen ref the flow resolves to. */
  endingRef: string;
}

/* --------------------------- Variable state --------------------------- */

/** Seed variable state from the form's variable definitions and their defaults. */
export function initVariables(defs: FlowVariable[]): VariableValues {
  const vars: VariableValues = {};
  for (const def of defs) {
    if (def.type === "number") {
      vars[def.name] = def.defaultValue != null ? Number(def.defaultValue) || 0 : 0;
    } else {
      vars[def.name] = def.defaultValue ?? "";
    }
  }
  return vars;
}

/** Apply one variable action (add/subtract/multiply/set) to the state. */
function applyAction(action: LogicAction, vars: VariableValues): void {
  if (action.type === "jump") return;
  const current = vars[action.variable];
  if (action.type === "set") {
    // `set` may target a string or number variable.
    const asNum = Number(action.value);
    vars[action.variable] =
      typeof current === "number" && !Number.isNaN(asNum) ? asNum : action.value;
    return;
  }
  // Arithmetic ops coerce both sides to numbers.
  const base = typeof current === "number" ? current : Number(current) || 0;
  const operand = Number(action.value) || 0;
  if (action.type === "add") vars[action.variable] = base + operand;
  else if (action.type === "subtract") vars[action.variable] = base - operand;
  else if (action.type === "multiply") vars[action.variable] = base * operand;
}

/* --------------------------- Clause evaluation --------------------------- */

/** A comparable projection of an answer value for operator checks. */
interface Comparable {
  answered: boolean;
  text: string | null;
  number: number | null;
  list: string[] | null;
}

function toComparable(value: AnswerValue | null | undefined): Comparable {
  if (value == null) return { answered: false, text: null, number: null, list: null };
  if ("text" in value) return projectScalar(value.text);
  if ("email" in value) return projectScalar(value.email);
  if ("url" in value) return projectScalar(value.url);
  if ("phone" in value) return projectScalar(value.phone);
  if ("number" in value)
    return { answered: true, text: String(value.number), number: value.number, list: null };
  if ("boolean" in value)
    return { answered: true, text: value.boolean ? "true" : "false", number: value.boolean ? 1 : 0, list: null };
  if ("date" in value) return projectScalar(value.date);
  if ("choices" in value) {
    const labels = [...value.choices.labels];
    if (value.choices.other) labels.push(value.choices.other);
    return { answered: labels.length > 0, text: labels.join(", "), number: null, list: labels };
  }
  if ("ranking" in value)
    return { answered: value.ranking.length > 0, text: value.ranking.join(", "), number: null, list: value.ranking };
  if ("matrix" in value) {
    const entries = Object.values(value.matrix);
    return { answered: entries.length > 0, text: entries.join(", "), number: null, list: entries };
  }
  if ("fileUrl" in value)
    return { answered: !!value.fileName, text: value.fileName, number: null, list: null };
  return { answered: false, text: null, number: null, list: null };
}

function projectScalar(raw: string): Comparable {
  const trimmed = raw.trim();
  const num = trimmed === "" ? null : Number(trimmed);
  return {
    answered: trimmed !== "",
    text: raw,
    number: num != null && !Number.isNaN(num) ? num : null,
    list: null,
  };
}

/** Project a variable's current value into the same comparable shape. */
function variableComparable(value: number | string | undefined): Comparable {
  if (value == null) return { answered: false, text: null, number: null, list: null };
  if (typeof value === "number")
    return { answered: true, text: String(value), number: value, list: null };
  return projectScalar(value);
}

/**
 * Evaluate a single clause against the current answer/variable state.
 *
 * Operator semantics (spec §3 logic_rules):
 * - is / is_not          equality (choice membership for multi-select)
 * - contains / begins_with  substring / prefix on the textual projection
 * - gt / lt / gte / lte  numeric comparison
 * - is_answered / is_not_answered  presence check (ignores `value`)
 */
function evaluateClause(clause: LogicClause, ctx: EvalCtx): boolean {
  const subject = clause.variable
    ? variableComparable(ctx.vars[clause.variable])
    : toComparable(clause.fieldRef ? ctx.answers.get(clause.fieldRef) : null);

  switch (clause.operator) {
    case "is_answered":
      return subject.answered;
    case "is_not_answered":
      return !subject.answered;
  }

  if (!subject.answered) return false; // nothing to compare against
  const target = clause.value;

  switch (clause.operator) {
    case "is":
      return matchesEquality(subject, target);
    case "is_not":
      return !matchesEquality(subject, target);
    case "contains":
      return (subject.text ?? "").toLowerCase().includes(String(target).toLowerCase());
    case "begins_with":
      return (subject.text ?? "").toLowerCase().startsWith(String(target).toLowerCase());
    case "gt":
    case "lt":
    case "gte":
    case "lte": {
      const a = subject.number;
      const b = typeof target === "number" ? target : Number(target);
      if (a == null || Number.isNaN(b)) return false;
      if (clause.operator === "gt") return a > b;
      if (clause.operator === "lt") return a < b;
      if (clause.operator === "gte") return a >= b;
      return a <= b;
    }
    default:
      return false;
  }
}

/** Equality across the textual / numeric / list projections of an answer. */
function matchesEquality(subject: Comparable, target: LogicClause["value"]): boolean {
  if (target == null) return false;
  if (subject.list) {
    const t = String(target).toLowerCase();
    return subject.list.some((l) => l.toLowerCase() === t);
  }
  if (typeof target === "boolean") return subject.number === (target ? 1 : 0);
  if (typeof target === "number") return subject.number === target;
  return (subject.text ?? "").toLowerCase() === String(target).toLowerCase();
}

interface EvalCtx {
  answers: Map<string, AnswerValue>;
  vars: VariableValues;
}

/** Evaluate an AND/OR group. Empty groups are vacuously true (an always-jump). */
function evaluateGroup(group: LogicConditionGroup, ctx: EvalCtx): boolean {
  if (!group.clauses || group.clauses.length === 0) return true;
  if (group.op === "or") return group.clauses.some((c) => evaluateClause(c, ctx));
  return group.clauses.every((c) => evaluateClause(c, ctx));
}

/* ------------------------------ Traversal ------------------------------ */

/**
 * Resolve the transition out of a field (or the fallback slot when ref===null).
 * Applies the variable actions of every matching rule, in rule order, and
 * returns the first jump target encountered (Typeform: first jump wins).
 */
function resolveTransition(
  ref: string | null,
  rulesByRef: Map<string | null, FlowRule[]>,
  ctx: EvalCtx,
): string | null {
  const rules = rulesByRef.get(ref);
  if (!rules) return null;
  let jumpTo: string | null = null;
  for (const rule of rules) {
    if (!evaluateGroup(rule.conditions, ctx)) continue;
    for (const action of rule.actions) {
      if (action.type === "jump") {
        if (jumpTo == null) jumpTo = action.toRef;
      } else {
        applyAction(action, ctx.vars);
      }
    }
  }
  return jumpTo;
}

function groupRules(rules: FlowRule[]): Map<string | null, FlowRule[]> {
  const map = new Map<string | null, FlowRule[]>();
  for (const rule of [...rules].sort((a, b) => a.position - b.position)) {
    const key = rule.fieldRef ?? null;
    const list = map.get(key) ?? [];
    list.push(rule);
    map.set(key, list);
  }
  return map;
}

/**
 * Replay the form traversal for a given (possibly partial) answer set and
 * return the visited path, per-step variable snapshots, final variables, and
 * the resolved ending ref. Deterministic: the client re-runs this on every
 * answer change; the server runs it once on submit.
 */
export function runFlow(input: FlowInput, answers: Map<string, AnswerValue>): FlowResult {
  const order = byPosition(input.fields);
  const indexByRef = new Map(order.map((f, i) => [f.ref, i] as const));
  const endingSet = new Set(input.endingRefs);
  const rulesByRef = groupRules(input.rules);

  const ctx: EvalCtx = { answers, vars: initVariables(input.variables) };
  const path: string[] = [];
  const varsAt: Record<string, VariableValues> = {};
  const seen = new Set<string>();

  let i = 0;
  let endingRef = input.endingRefs[0] ?? "default";

  while (i < order.length) {
    const field = order[i]!;
    if (seen.has(field.ref)) break; // guard against cyclic back-jumps
    seen.add(field.ref);
    path.push(field.ref);
    varsAt[field.ref] = { ...ctx.vars };

    const jump = resolveTransition(field.ref, rulesByRef, ctx);
    if (jump != null) {
      if (endingSet.has(jump)) {
        endingRef = jump;
        return { path, varsAt, variables: ctx.vars, endingRef };
      }
      const next = indexByRef.get(jump);
      if (next == null) {
        i++; // jump target was deleted — fall through linearly
      } else {
        i = next;
      }
    } else {
      i++;
    }
  }

  // "After all fields" fallback rules can still route to a specific ending.
  const fallbackJump = resolveTransition(null, rulesByRef, ctx);
  if (fallbackJump != null && endingSet.has(fallbackJump)) endingRef = fallbackJump;

  return { path, varsAt, variables: ctx.vars, endingRef };
}
