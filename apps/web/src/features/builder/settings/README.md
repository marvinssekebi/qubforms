# Logic builder — known issues

## 🐞 Logic rules on yes/no & choice fields silently never match

**Status:** ✅ fixed 2026-06-14 (see _Suggested fix_ below, now implemented in
[`LogicPanel.tsx`](./LogicPanel.tsx) via `defaultClauseValue`) · **Severity:** high
(silent failure on the most common branching pattern) · **Found:** 2026-06-13, manual
E2E on `feature/theme-editor-enhancements`

> **Verified:** new yes/no rule (value dropdown left untouched) now seeds `value: true`,
> and answering "Yes" jumps as configured. Confirmed end-to-end against the seeded
> Event RSVP form.

### Symptom

Add a logic rule on a `yes_no` (or `multiple_choice`) question, leave the condition
value at the option the dropdown already shows (e.g. "Yes"), and save. The rule
**never matches at runtime** — the jump/variable action silently never fires — even
though the builder UI looks completely correct. No error, no validation warning.

Most likely to bite the single most common branching pattern: _"If answer is Yes → jump"_.

### Root cause

A controlled-`<select>` empty-value desync in [`LogicPanel.tsx`](./LogicPanel.tsx):

1. `addRule()` ([LogicPanel.tsx:92](./LogicPanel.tsx#L92)) and `addClause()`
   ([LogicPanel.tsx:184](./LogicPanel.tsx#L184)) seed every new clause with `value: ""`.
2. For a yes/no field, `ValueInput` renders
   `<select value={String(clause.value ?? "true")}>` ([LogicPanel.tsx:431](./LogicPanel.tsx#L431))
   with options `true`/`false`. When `clause.value === ""`, the bound value matches no
   `<option>`, so the browser **displays the first option ("Yes")** while React's state
   stays `""`. `onChange` never fires until the user actively picks an option, so the
   clause is persisted as `{"value":"","operator":"is"}`.
3. In the engine, `matchesEquality` ([packages/shared/src/logic/engine.ts:205](../../../../../../packages/shared/src/logic/engine.ts#L205))
   compares the answer's text projection against the target: `"true" === ""` → **false**.
   The condition is never satisfied, regardless of how the respondent answers.

The same trap applies to the `multiple_choice` value dropdown, whose default is
`"— choose —"` → `""` ([LogicPanel.tsx:444](./LogicPanel.tsx#L444)).

### Evidence

Reproduced against the seeded **Event RSVP** form. Built _"If 'Will you be attending?'
is Yes → add 10 to `score`"_ without touching the value dropdown. The respondent
answered **Yes**, but `score` stayed `0` and the flow took the `score < 10` branch.

Inspecting the persisted rule (GET `/api/forms/:id`) confirmed the stored clause:

```json
{ "value": "", "fieldRef": "15fkljnzrb", "operator": "is" }
```

DOM/React desync, confirmed live: `selectEl.value` reported `"true"` while the
persisted clause value was `""`. Explicitly re-selecting an option fixed the stored
value to `{ "value": true, ... }`, after which both branches resolved correctly:

| "Will you be attending?" | `score` | Resolved ending |
| ------------------------ | ------- | --------------- |
| Yes                      | 10      | "Thank you!" (`score ≥ 10`) ✓ |
| No                       | 0       | "We'll miss you" (`score < 10`) ✓ |

**The engine is correct** — it faithfully evaluates the data it's given. The defect is
entirely in the builder seeding an invalid default value.

### Suggested fix

Initialize the clause `value` to a valid default for the subject field's type, instead
of `""`:

- In `addRule()` / `addClause()`, when the subject field is `yes_no`/`legal`, default
  `value: true`; for `multiple_choice`/`dropdown`, default to the first choice label.
- Mirror the same defaulting in `onSubjectChange` ([LogicPanel.tsx:363](./LogicPanel.tsx#L363)),
  so switching a clause's subject to a choice/boolean field also resets the value to a
  valid option rather than carrying over a stale/empty one.

Alternatively (or additionally), surface an explicit unset state in the value dropdowns
and validate that a choice/boolean clause has a non-empty value before allowing save.

### Regression test idea

A `runFlow` unit test in `packages/shared` that asserts a yes/no `is true` clause built
the way the UI builds it (i.e. a clause whose value is the _seeded default_) actually
matches a `{ boolean: true }` answer — this would have caught the empty-string default.
