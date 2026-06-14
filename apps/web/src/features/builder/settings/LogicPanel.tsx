import * as React from "react";
import { Plus, Trash2, CornerDownRight } from "lucide-react";
import {
  LOGIC_OPERATORS,
  type FieldDto,
  type FormDetailDto,
  type LogicAction,
  type LogicClause,
  type LogicConditionGroup,
  type LogicOperator,
  type LogicRuleDto,
  type CreateLogicRuleInput,
  type UpdateLogicRuleInput,
} from "@qub/shared";
import { Button } from "@/components/ui/button";

const OPERATOR_LABELS: Record<LogicOperator, string> = {
  is: "is",
  is_not: "is not",
  contains: "contains",
  begins_with: "begins with",
  gt: "greater than",
  lt: "less than",
  gte: "is at least",
  lte: "is at most",
  is_answered: "is answered",
  is_not_answered: "is not answered",
};

const NO_VALUE_OPS = new Set<LogicOperator>(["is_answered", "is_not_answered"]);

type VarAction = Extract<LogicAction, { type: "set" | "add" | "subtract" | "multiply" }>;

const VARIABLE_OPS = [
  { value: "set", label: "set to" },
  { value: "add", label: "add" },
  { value: "subtract", label: "subtract" },
  { value: "multiply", label: "multiply by" },
] as const;

const selectCls =
  "h-8 rounded-md border border-line bg-surface px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400";
const inputCls =
  "h-8 rounded-md border border-line bg-surface px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400";

function fieldLabel(f: FieldDto, i: number): string {
  return `${i + 1}. ${f.title?.trim() || "Untitled question"}`;
}

/**
 * The value a new/retargeted clause should carry so it actually matches.
 *
 * Yes/no and choice fields render their value as a `<select>`. Seeding `""`
 * there is a silent footgun: the control *displays* its first option while the
 * persisted value stays empty, so `is`/`is_not` never match (see README). Give
 * those fields a concrete first value; free-text fields are fine with "".
 */
function defaultClauseValue(field: FieldDto | undefined): LogicClause["value"] {
  if (!field) return "";
  if (field.type === "yes_no" || field.type === "legal") return true;
  const firstChoice = field.properties.choices?.[0];
  if (firstChoice) return firstChoice.label;
  return "";
}

/** Whether a field's value control is a fixed-option `<select>` (vs. free text). */
function isChoiceLike(field: FieldDto | undefined): boolean {
  if (!field) return false;
  return (
    field.type === "yes_no" ||
    field.type === "legal" ||
    (field.properties.choices?.length ?? 0) > 0
  );
}

export function LogicPanel({
  form,
  field,
  onManageVariables,
  onCreate,
  onUpdate,
  onDelete,
}: {
  form: FormDetailDto;
  field: FieldDto;
  onManageVariables: () => void;
  onCreate: (input: CreateLogicRuleInput) => void;
  onUpdate: (ruleId: string, patch: UpdateLogicRuleInput) => void;
  onDelete: (ruleId: string) => void;
}) {
  const rules = React.useMemo(
    () =>
      form.logic
        .filter((r) => r.fieldRef === field.ref)
        .sort((a, b) => a.position - b.position),
    [form.logic, field.ref],
  );

  // Jump destinations: any other question + any ending screen.
  const destinations = React.useMemo(() => {
    const fields = form.fields
      .map((f, i) => ({ ref: f.ref, label: fieldLabel(f, i) }))
      .filter((d) => d.ref !== field.ref);
    const endings = form.endings.map((e) => ({
      ref: e.ref,
      label: `Ending: ${e.title?.trim() || "Thank you"}`,
    }));
    return [...fields, ...endings];
  }, [form.fields, form.endings, field.ref]);

  function addRule() {
    const nextRef = destinations[0]?.ref;
    const input: CreateLogicRuleInput = {
      fieldRef: field.ref,
      position: rules.length,
      conditions: {
        op: "and",
        clauses: [
          {
            fieldRef: field.ref,
            operator: "is" as LogicOperator,
            value: defaultClauseValue(field),
          },
        ],
      },
      actions: nextRef ? [{ type: "jump", toRef: nextRef }] : [],
    };
    onCreate(input);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">
          Logic
        </span>
        <button
          type="button"
          onClick={onManageVariables}
          className="text-xs font-medium text-brand hover:underline"
        >
          Variables ({form.variables.length})
        </button>
      </div>

      <p className="text-xs text-muted">
        Add rules to jump to another question or ending, or to update variables,
        based on this answer.
      </p>

      {rules.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-xs text-muted">
          No logic yet. Answers flow to the next question by default.
        </p>
      ) : (
        rules.map((rule) => (
          <RuleEditor
            key={rule.id}
            rule={rule}
            form={form}
            field={field}
            destinations={destinations}
            onUpdate={onUpdate}
            onDelete={onDelete}
          />
        ))
      )}

      <Button variant="outline" size="sm" className="w-full" onClick={addRule}>
        <Plus className="h-4 w-4" /> Add rule
      </Button>
    </div>
  );
}

function RuleEditor({
  rule,
  form,
  field,
  destinations,
  onUpdate,
  onDelete,
}: {
  rule: LogicRuleDto;
  form: FormDetailDto;
  field: FieldDto;
  destinations: { ref: string; label: string }[];
  onUpdate: (ruleId: string, patch: UpdateLogicRuleInput) => void;
  onDelete: (ruleId: string) => void;
}) {
  // Local mirror so typing doesn't fire a request per keystroke; commit on blur.
  const [conditions, setConditions] = React.useState<LogicConditionGroup>(rule.conditions);
  const [actions, setActions] = React.useState<LogicAction[]>(rule.actions);

  const jump = actions.find((a) => a.type === "jump") as
    | Extract<LogicAction, { type: "jump" }>
    | undefined;
  const varActions = actions.filter((a) => a.type !== "jump") as VarAction[];

  const commitConditions = (next: LogicConditionGroup) => {
    setConditions(next);
    onUpdate(rule.id, { conditions: next });
  };
  const commitActions = (next: LogicAction[]) => {
    setActions(next);
    onUpdate(rule.id, { actions: next });
  };

  const setClause = (idx: number, patch: Partial<LogicClause>) => {
    const clauses = conditions.clauses.map((c, i) => (i === idx ? { ...c, ...patch } : c));
    commitConditions({ ...conditions, clauses });
  };
  const addClause = () =>
    commitConditions({
      ...conditions,
      clauses: [
        ...conditions.clauses,
        { fieldRef: field.ref, operator: "is", value: defaultClauseValue(field) },
      ],
    });
  const removeClause = (idx: number) =>
    commitConditions({
      ...conditions,
      clauses: conditions.clauses.filter((_, i) => i !== idx),
    });

  const setJump = (toRef: string) => {
    const rest = actions.filter((a) => a.type !== "jump");
    commitActions(toRef ? [...rest, { type: "jump", toRef }] : rest);
  };
  const setVarAction = (idx: number, patch: Partial<VarAction>) => {
    let i = -1;
    const next = actions.map((a): LogicAction => {
      if (a.type === "jump") return a;
      i++;
      if (i !== idx) return a;
      return {
        type: patch.type ?? a.type,
        variable: patch.variable ?? a.variable,
        value: patch.value ?? a.value,
      };
    });
    commitActions(next);
  };
  const addVarAction = () => {
    const name = form.variables[0]?.name;
    if (!name) return;
    commitActions([...actions, { type: "add", variable: name, value: 1 }]);
  };
  const removeVarAction = (idx: number) => {
    let i = -1;
    const next = actions.filter((a) => {
      if (a.type === "jump") return true;
      i++;
      return i !== idx;
    });
    commitActions(next);
  };

  return (
    <div className="space-y-3 rounded-lg border border-line bg-canvas p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-ink">If</span>
        <div className="flex items-center gap-2">
          {conditions.clauses.length > 1 ? (
            <select
              value={conditions.op}
              onChange={(e) =>
                commitConditions({ ...conditions, op: e.target.value as "and" | "or" })
              }
              className={selectCls}
            >
              <option value="and">all match</option>
              <option value="or">any match</option>
            </select>
          ) : null}
          <button
            type="button"
            onClick={() => onDelete(rule.id)}
            aria-label="Delete rule"
            className="rounded p-1 text-muted hover:bg-surface hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {conditions.clauses.map((clause, idx) => (
        <ClauseRow
          key={idx}
          clause={clause}
          form={form}
          canRemove={conditions.clauses.length > 1}
          onChange={(patch) => setClause(idx, patch)}
          onRemove={() => removeClause(idx)}
        />
      ))}

      <button
        type="button"
        onClick={addClause}
        className="flex items-center gap-1 text-xs font-medium text-brand hover:underline"
      >
        <Plus className="h-3 w-3" /> Add condition
      </button>

      {/* Actions */}
      <div className="space-y-2 border-t border-line pt-3">
        <div className="flex items-center gap-2">
          <CornerDownRight className="h-3.5 w-3.5 text-muted" />
          <span className="text-xs font-semibold text-ink">Then jump to</span>
        </div>
        <select value={jump?.toRef ?? ""} onChange={(e) => setJump(e.target.value)} className={`${selectCls} w-full`}>
          <option value="">— next question (no jump) —</option>
          {destinations.map((d) => (
            <option key={d.ref} value={d.ref}>
              {d.label}
            </option>
          ))}
        </select>

        {varActions.map((a, idx) => (
          <div key={idx} className="flex items-center gap-1.5">
            <select
              value={a.variable}
              onChange={(e) => setVarAction(idx, { variable: e.target.value })}
              className={selectCls}
            >
              {form.variables.map((v) => (
                <option key={v.id} value={v.name}>
                  {v.name}
                </option>
              ))}
            </select>
            <select
              value={a.type}
              onChange={(e) => setVarAction(idx, { type: e.target.value as VarAction["type"] })}
              className={selectCls}
            >
              {VARIABLE_OPS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <input
              defaultValue={String(a.value)}
              onBlur={(e) => {
                const num = Number(e.target.value);
                setVarAction(idx, { value: Number.isNaN(num) ? e.target.value : num });
              }}
              className={`${inputCls} w-16`}
            />
            <button
              type="button"
              onClick={() => removeVarAction(idx)}
              aria-label="Remove variable action"
              className="rounded p-1 text-muted hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

        {form.variables.length > 0 ? (
          <button
            type="button"
            onClick={addVarAction}
            className="flex items-center gap-1 text-xs font-medium text-brand hover:underline"
          >
            <Plus className="h-3 w-3" /> Update a variable
          </button>
        ) : null}
      </div>
    </div>
  );
}

function ClauseRow({
  clause,
  form,
  canRemove,
  onChange,
  onRemove,
}: {
  clause: LogicClause;
  form: FormDetailDto;
  canRemove: boolean;
  onChange: (patch: Partial<LogicClause>) => void;
  onRemove: () => void;
}) {
  const subjectKey = clause.variable ? `var:${clause.variable}` : `field:${clause.fieldRef ?? ""}`;
  const subjectField = clause.fieldRef
    ? form.fields.find((f) => f.ref === clause.fieldRef)
    : undefined;
  const needsValue = !NO_VALUE_OPS.has(clause.operator);

  function onSubjectChange(key: string) {
    if (key.startsWith("var:")) {
      onChange({ variable: key.slice(4), fieldRef: undefined });
      return;
    }
    const ref = key.slice(6);
    const nextField = form.fields.find((f) => f.ref === ref);
    const patch: Partial<LogicClause> = { fieldRef: ref, variable: undefined };
    // Retargeting onto a choice/boolean field needs a concrete value; carrying
    // over an empty/stale value would silently never match (see README).
    if (isChoiceLike(nextField)) patch.value = defaultClauseValue(nextField);
    onChange(patch);
  }

  return (
    <div className="space-y-1.5 rounded-md bg-surface p-2">
      <div className="flex items-center gap-1.5">
        <select value={subjectKey} onChange={(e) => onSubjectChange(e.target.value)} className={`${selectCls} flex-1`}>
          <optgroup label="Questions">
            {form.fields.map((f, i) => (
              <option key={f.ref} value={`field:${f.ref}`}>
                {fieldLabel(f, i)}
              </option>
            ))}
          </optgroup>
          {form.variables.length > 0 ? (
            <optgroup label="Variables">
              {form.variables.map((v) => (
                <option key={v.id} value={`var:${v.name}`}>
                  {v.name}
                </option>
              ))}
            </optgroup>
          ) : null}
        </select>
        {canRemove ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove condition"
            className="rounded p-1 text-muted hover:text-red-600"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        ) : null}
      </div>
      <div className="flex items-center gap-1.5">
        <select
          value={clause.operator}
          onChange={(e) => onChange({ operator: e.target.value as LogicOperator })}
          className={selectCls}
        >
          {LOGIC_OPERATORS.map((op) => (
            <option key={op} value={op}>
              {OPERATOR_LABELS[op]}
            </option>
          ))}
        </select>
        {needsValue ? <ValueInput clause={clause} field={subjectField} onChange={onChange} /> : null}
      </div>
    </div>
  );
}

function ValueInput({
  clause,
  field,
  onChange,
}: {
  clause: LogicClause;
  field: FieldDto | undefined;
  onChange: (patch: Partial<LogicClause>) => void;
}) {
  // Offer a dropdown of valid values for choice-like fields; text otherwise.
  if (field?.type === "yes_no" || field?.type === "legal") {
    return (
      <select
        value={String(clause.value ?? "true")}
        onChange={(e) => onChange({ value: e.target.value === "true" })}
        className={`${selectCls} flex-1`}
      >
        <option value="true">Yes</option>
        <option value="false">No</option>
      </select>
    );
  }
  const choices = field?.properties.choices;
  if (choices && choices.length > 0) {
    return (
      <select
        value={String(clause.value ?? "")}
        onChange={(e) => onChange({ value: e.target.value })}
        className={`${selectCls} flex-1`}
      >
        <option value="">— choose —</option>
        {choices.map((c) => (
          <option key={c.id} value={c.label}>
            {c.label || "(empty)"}
          </option>
        ))}
      </select>
    );
  }
  return (
    <input
      defaultValue={clause.value == null ? "" : String(clause.value)}
      onBlur={(e) => onChange({ value: e.target.value })}
      placeholder="value"
      className={`${inputCls} flex-1`}
    />
  );
}
