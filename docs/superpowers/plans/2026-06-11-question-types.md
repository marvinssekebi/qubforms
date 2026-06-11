# Five New Question Types Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add five native question types — slider, time, currency, address, signature — each as a full vertical slice (registry → props → validation → renderer → builder settings → results summary), plus an additive `field_type` enum migration.

**Architecture:** Five independent slices following the existing field-type pattern; no new abstractions. Pure logic (props/validation/summary/recall) lives in `@qub/shared` and is unit-tested with Vitest; the renderer/builder UI is verified manually. Type-agnostic scaffolding lands first so each subsequent per-type task keeps the build green and tested.

**Tech Stack:** TypeScript, Zod, Drizzle ORM + PostgreSQL, React 19 (native HTML controls only), Vitest (new in `packages/shared`).

**Spec:** `docs/superpowers/specs/2026-06-11-question-types-design.md`
**Branch:** `feature/question-types` (already created off `main`).

---

## Build invariants (read first)

- **`FIELD_REGISTRY` and `FIELD_PROPERTY_SCHEMAS` are `Record<FieldType, …>`** and there's a runtime guard (`FIELD_TYPES.length !== Object.keys(FIELD_PROPERTY_SCHEMAS).length`). So the moment a type is added to `FIELD_TYPES`, that same task MUST add its registry meta + property schema or the build breaks. Each per-type task does both.
- **`validateAnswer`, `summarizeField`, `FieldInput`, `QuestionSettings`, `answerToText` all have a `default` branch**, so a missing per-type case degrades gracefully rather than breaking the build — but each task adds the real case anyway.
- **The `SummaryView` `FieldData` switch is exhaustive (no default).** Adding the `"stat"` member to `SummaryData` requires adding its `SummaryView` branch in the same commit. Both land in Task 1.
- **Migrations:** each per-type task generates + applies one `ALTER TYPE "field_type" ADD VALUE '<type>'` migration. Verify the generated SQL is purely additive before applying.

---

## File Structure

**New:**
- `packages/shared/vitest.config.ts` — Vitest config.
- `packages/shared/src/countries.ts` — `COUNTRIES` ISO-3166 list.
- `packages/shared/src/fields/answers.test.ts` — validation tests.
- `packages/shared/src/fields/properties.test.ts` — prop-default tests.
- `packages/shared/src/results/summarize.test.ts` — summary tests.
- `packages/shared/src/logic/recall.test.ts` — answerToText tests.

**Modified (across tasks):** `constants.ts`, `domain.ts`, `fields/registry.ts`, `fields/properties.ts`, `fields/answers.ts`, `logic/recall.ts`, `results/types.ts`, `results/summarize.ts`, `package.json` (shared); `renderer/FieldInput.tsx`, `builder/settings/QuestionSettings.tsx`, `builder/field-icon.tsx`, `results/SummaryView.tsx` (web); generated Drizzle migrations.

---

## Task 1: Scaffolding (Vitest, constants, answer shapes, stat summary)

No change to `FIELD_TYPES` here, so the build stays green throughout.

**Files:**
- Create: `packages/shared/vitest.config.ts`, `packages/shared/src/countries.ts`, `packages/shared/src/logic/recall.test.ts`
- Modify: `packages/shared/package.json`, `packages/shared/src/constants.ts`, `packages/shared/src/domain.ts`, `packages/shared/src/fields/answers.ts`, `packages/shared/src/logic/recall.ts`, `packages/shared/src/results/types.ts`, `packages/shared/src/results/summarize.ts`, `apps/web/src/features/results/SummaryView.tsx`, `packages/shared/src/index.ts`

- [ ] **Step 1: Add Vitest to the shared package**

Run: `cd packages/shared && pnpm add -D vitest`
Then add to `packages/shared/package.json` `scripts` (next to the existing `typecheck` script):
```json
    "test": "vitest run",
```

- [ ] **Step 2: Vitest config**

Create `packages/shared/vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["src/**/*.test.ts"], environment: "node" },
});
```

- [ ] **Step 3: Add `CURRENCIES` constant**

Append to `packages/shared/src/constants.ts`:
```ts
/** Curated ISO-4217 currencies offered by the `currency` field type. */
export const CURRENCIES = [
  { code: "USD", symbol: "$" },
  { code: "EUR", symbol: "€" },
  { code: "GBP", symbol: "£" },
  { code: "CAD", symbol: "$" },
  { code: "AUD", symbol: "$" },
  { code: "JPY", symbol: "¥" },
  { code: "CHF", symbol: "CHF" },
  { code: "INR", symbol: "₹" },
  { code: "BRL", symbol: "R$" },
  { code: "MXN", symbol: "$" },
] as const;
export type CurrencyCode = (typeof CURRENCIES)[number]["code"];
export const CURRENCY_CODES = CURRENCIES.map((c) => c.code) as [CurrencyCode, ...CurrencyCode[]];
```

- [ ] **Step 4: Add `COUNTRIES` list**

Create `packages/shared/src/countries.ts`. This is static reference data — the `COUNTRIES` array must contain the **complete ISO-3166-1 alpha-2 set (all 249 territories)** as `{ code, name }` objects, sorted alphabetically by `name`. The shape is shown below; the implementer fills in the full set (it's a well-known standard dataset — generate it, don't hand-curate a partial list, since `address` validation rejects any country not present):
```ts
/** ISO-3166-1 alpha-2 countries for the `address` field's country dropdown. */
export const COUNTRIES = [
  { code: "AF", name: "Afghanistan" },
  { code: "AL", name: "Albania" },
  { code: "DZ", name: "Algeria" },
  // … all 249 ISO-3166-1 alpha-2 entries, alphabetical by name …
  { code: "ZW", name: "Zimbabwe" },
] as const;
export type CountryCode = (typeof COUNTRIES)[number]["code"];
export const COUNTRY_CODES = COUNTRIES.map((c) => c.code) as [CountryCode, ...CountryCode[]];
```

- [ ] **Step 5: Export new modules from the barrel**

In `packages/shared/src/index.ts`, add (next to the existing `export * from "./constants"`):
```ts
export * from "./countries";
```
(Confirm `./constants` is already re-exported so `CURRENCIES` is exposed.)

- [ ] **Step 6: Add the two new `AnswerValue` members + `AddressValue`**

In `packages/shared/src/domain.ts`, add to the `AnswerValue` union (after the `{ matrix: … }` member):
```ts
  | { time: string }
  | { address: AddressValue };
```
And add the interface above the union:
```ts
export interface AddressValue {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}
```

- [ ] **Step 7: Extend `answerValueSchema` + `isEmpty`**

In `packages/shared/src/fields/answers.ts`, add to the `answerValueSchema` union (after the `matrix` member):
```ts
  z.object({ time: z.string() }),
  z.object({
    address: z.object({
      line1: z.string(),
      line2: z.string().optional(),
      city: z.string(),
      state: z.string(),
      postalCode: z.string(),
      country: z.string(),
    }),
  }),
```
And add to `isEmpty()` (before the final `return false`):
```ts
  if ("time" in value) return value.time.trim() === "";
  if ("address" in value) return value.address.line1.trim() === "";
```

- [ ] **Step 8: Teach `answerToText` the new shapes (with test first)**

Create `packages/shared/src/logic/recall.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { answerToText } from "./recall";

describe("answerToText", () => {
  it("renders time", () => {
    expect(answerToText({ time: "14:30" })).toBe("14:30");
  });
  it("renders a full address, omitting empty parts", () => {
    expect(
      answerToText({
        address: { line1: "1 Main St", line2: "", city: "Austin", state: "TX", postalCode: "78701", country: "US" },
      }),
    ).toBe("1 Main St, Austin, TX 78701, US");
  });
});
```

Run: `cd packages/shared && pnpm test`
Expected: FAIL (answerToText returns "" for these).

Then in `packages/shared/src/logic/recall.ts`, add before `return "";` in `answerToText`:
```ts
  if ("time" in value) return value.time;
  if ("address" in value) {
    const a = value.address;
    const parts = [a.line1, a.line2, a.city, `${a.state} ${a.postalCode}`.trim(), a.country]
      .map((s) => (s ?? "").trim())
      .filter(Boolean);
    return parts.join(", ");
  }
```

Run: `cd packages/shared && pnpm test`
Expected: PASS.

- [ ] **Step 9: Add the `"stat"` summary member + SummaryView branch**

In `packages/shared/src/results/types.ts`, add to the `SummaryData` union (before `{ kind: "none" }`):
```ts
  | { kind: "stat"; average: number; min: number; max: number; sum: number; count: number; symbol?: string }
```

In `apps/web/src/features/results/SummaryView.tsx`, add a case to the `FieldData` switch (before `case "none":`):
```tsx
    case "stat":
      return (
        <div className="flex flex-wrap gap-6">
          <Average value={data.average} label="Average" />
          <Average value={data.min} label="Min" />
          <Average value={data.max} label="Max" />
          <Average value={data.sum} label="Sum" />
          <Average value={data.count} label="Responses" />
        </div>
      );
```
(`Average` already exists in this file and takes a numeric `value`. v1 renders the five raw numbers; `data.symbol` is carried on the union for future symbol formatting but is not rendered in the block. Not referencing it in this case is fine — TypeScript does not flag unused discriminated-union fields.)

- [ ] **Step 10: Typecheck + test + commit**

Run: `cd packages/shared && npx tsc --noEmit && pnpm test` → exit 0, tests pass.
Run: `cd apps/web && npx tsc --noEmit` → exit 0 (the `"stat"` branch satisfies the exhaustive switch).
```bash
git add packages/shared apps/web/src/features/results/SummaryView.tsx
git commit -m "feat(fields): scaffolding for new question types (vitest, constants, answer shapes, stat summary)"
```

---

## Task 2: `slider`

**Files:** `constants.ts`, `fields/registry.ts`, `fields/properties.ts`, `fields/answers.ts`, `results/summarize.ts`, `builder/field-icon.tsx`, `renderer/FieldInput.tsx`, `builder/settings/QuestionSettings.tsx`; Test: `fields/properties.test.ts`, `fields/answers.test.ts`, `results/summarize.test.ts`; generated migration.

- [ ] **Step 1: Add to `FIELD_TYPES`**

In `packages/shared/src/constants.ts`, add `"slider",` to the `FIELD_TYPES` array (after `"opinion_scale"` to sit with the rating group).

- [ ] **Step 2: Registry meta**

In `packages/shared/src/fields/registry.ts`, add to `FIELD_REGISTRY`:
```ts
  slider: {
    type: "slider",
    label: "Slider",
    icon: "SlidersHorizontal",
    group: "rating",
    description: "Drag along a continuous scale.",
    collectsAnswer: true,
  },
```

- [ ] **Step 3: Property schema (test first)**

Add to `packages/shared/src/fields/properties.test.ts` (create the file if it doesn't exist):
```ts
import { describe, expect, it } from "vitest";
import { defaultProperties } from "./properties";

describe("slider defaults", () => {
  it("defaults to 0..100 step 1", () => {
    const p = defaultProperties("slider");
    expect(p).toMatchObject({ min: 0, max: 100, step: 1 });
  });
});
```
Run: `cd packages/shared && pnpm test` → FAIL.

In `packages/shared/src/fields/properties.ts`, add the schema (reusing `labelsSchema` for left/right) and register it:
```ts
export const sliderProps = z.object({
  min: z.number().default(0),
  max: z.number().default(100),
  step: z.number().positive().default(1),
  labels: z.object({ left: z.string().max(60).default(""), right: z.string().max(60).default("") }).default({ left: "", right: "" }),
});
```
Add `slider: sliderProps,` to `FIELD_PROPERTY_SCHEMAS`.
Run: `cd packages/shared && pnpm test` → PASS.

- [ ] **Step 4: Validation (test first)**

Add to `packages/shared/src/fields/answers.test.ts` (create if missing):
```ts
import { describe, expect, it } from "vitest";
import { validateAnswer } from "./answers";

describe("slider validation", () => {
  const props = { min: 0, max: 100, step: 5 };
  it("accepts an in-range on-step value", () => {
    expect(validateAnswer("slider", props, true, { number: 25 }).ok).toBe(true);
  });
  it("rejects out of range", () => {
    expect(validateAnswer("slider", props, true, { number: 150 }).ok).toBe(false);
  });
  it("rejects off-step", () => {
    expect(validateAnswer("slider", props, true, { number: 23 }).ok).toBe(false);
  });
});
```
Run: FAIL (slider hits `default: ok`).

In `packages/shared/src/fields/answers.ts`, add a case to the `validateAnswer` switch (before `default:`):
```ts
    case "slider": {
      if (!("number" in value)) return err("Please pick a value");
      const min = properties.min ?? 0;
      const max = properties.max ?? 100;
      const step = (properties.step as number) ?? 1;
      if (value.number < min || value.number > max) return err(`Must be between ${min} and ${max}`);
      if (step > 0 && Math.abs((value.number - min) % step) > 1e-9) return err(`Must be in steps of ${step}`);
      return ok;
    }
```
(`step` is read via index since `FieldProperties` already has `min`/`max`; add `step?: number;` to the `FieldProperties` interface in `domain.ts`.)
Run: PASS.

- [ ] **Step 5: Summary (stat) — test first**

Add to `packages/shared/src/results/summarize.test.ts` (create if missing):
```ts
import { describe, expect, it } from "vitest";
import { summarizeField } from "./summarize";

describe("slider summary", () => {
  it("produces stat aggregates", () => {
    const r = summarizeField("slider", { min: 0, max: 100 }, [{ number: 10 }, { number: 30 }]);
    expect(r).toMatchObject({ kind: "stat", average: 20, min: 10, max: 30, sum: 40, count: 2 });
  });
});
```
Run: FAIL.

In `packages/shared/src/results/summarize.ts`, add a `summarizeStat` helper and a case:
```ts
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
```
Add to the `summarizeField` switch (before `default:`):
```ts
    case "slider":
      return summarizeStat(values);
```
Run: PASS.

- [ ] **Step 6: Icon mapping**

In `apps/web/src/features/builder/field-icon.tsx`, add `SlidersHorizontal` to the lucide import and to the `ICONS` map.

- [ ] **Step 7: Renderer input**

In `apps/web/src/renderer/FieldInput.tsx`, add a case to the `switch` (before `default:`):
```tsx
    case "slider":
      return <SliderInput {...props} />;
```
And the component:
```tsx
function SliderInput({ field, value, onChange, disabled }: FieldInputProps) {
  const min = field.properties.min ?? 0;
  const max = field.properties.max ?? 100;
  const step = (field.properties.step as number) ?? 1;
  const current = value && "number" in value ? value.number : Math.round((min + max) / 2);
  const labels = field.properties.labels;
  return (
    <div className="w-full">
      <div className="mb-2 text-3xl font-bold" style={{ color: "var(--q-answer)" }}>{current}</div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={current}
        disabled={disabled}
        onChange={(e) => onChange({ number: Number(e.target.value) })}
        className="w-full accent-[var(--q-answer)]"
      />
      {labels && (labels.left || labels.right) ? (
        <div className="mt-1 flex justify-between text-xs opacity-70">
          <span>{labels.left}</span>
          <span>{labels.right}</span>
        </div>
      ) : null}
    </div>
  );
}
```

- [ ] **Step 8: Builder settings**

In `apps/web/src/features/builder/settings/QuestionSettings.tsx`, add a case to the `TypeSpecific` switch (uses the existing `NumberField` helper and the `Input` triple pattern from `opinion_scale`):
```tsx
    case "slider":
      return (
        <div className="space-y-3">
          <NumberField label="Minimum" value={(p.min as number) ?? 0} onChange={(v) => setProp({ min: v ?? 0 })} />
          <NumberField label="Maximum" value={(p.max as number) ?? 100} onChange={(v) => setProp({ max: v ?? 100 })} />
          <NumberField label="Step" value={(p.step as number) ?? 1} onChange={(v) => setProp({ step: v ?? 1 } as Partial<FieldProperties>)} />
          <div className="grid grid-cols-2 gap-2">
            {(["left", "right"] as const).map((side) => (
              <Input
                key={side}
                placeholder={side}
                value={p.labels?.[side] ?? ""}
                onChange={(e) => setProp({ labels: { ...(p.labels ?? {}), [side]: e.target.value } })}
                className="h-9 text-xs"
              />
            ))}
          </div>
        </div>
      );
```

- [ ] **Step 9: Migration**

Run: `cd apps/api && pnpm db:generate`. Inspect the new SQL: it must be only `ALTER TYPE "public"."field_type" ADD VALUE 'slider';` (purely additive, no enum recreation). Then `pnpm db:migrate`.

- [ ] **Step 10: Typecheck, test, commit**

Run: `cd packages/shared && npx tsc --noEmit && pnpm test` → green.
Run: `cd apps/api && npx tsc --noEmit && cd ../web && npx tsc --noEmit` → green.
```bash
git add packages/shared apps/web apps/api/drizzle
git commit -m "feat(fields): add slider question type"
```

---

## Task 3: `time`

**Files:** `constants.ts`, `fields/registry.ts`, `fields/properties.ts`, `fields/answers.ts`, `builder/field-icon.tsx`, `renderer/FieldInput.tsx`, `builder/settings/QuestionSettings.tsx`; Test: `fields/answers.test.ts`; generated migration. (Summary uses the default `text` path via `answerToText`, already handled in Task 1 — no `summarize.ts` change.)

- [ ] **Step 1: `FIELD_TYPES`** — add `"time",` (after `"date"`).

- [ ] **Step 2: Registry meta**
```ts
  time: {
    type: "time",
    label: "Time",
    icon: "Clock",
    group: "number_date",
    description: "Collect a time of day.",
    collectsAnswer: true,
  },
```

- [ ] **Step 3: Property schema**

In `properties.ts`:
```ts
export const timeProps = z.object({ use24Hour: z.boolean().default(true) });
```
Add `time: timeProps,` to `FIELD_PROPERTY_SCHEMAS`.

- [ ] **Step 4: Validation (test first)**

Add to `answers.test.ts`:
```ts
describe("time validation", () => {
  it("accepts HH:mm", () => expect(validateAnswer("time", {}, true, { time: "09:05" }).ok).toBe(true));
  it("accepts 23:59", () => expect(validateAnswer("time", {}, true, { time: "23:59" }).ok).toBe(true));
  it("rejects 24:00", () => expect(validateAnswer("time", {}, true, { time: "24:00" }).ok).toBe(false));
  it("rejects nonsense", () => expect(validateAnswer("time", {}, true, { time: "9am" }).ok).toBe(false));
});
```
Run: FAIL.

In `answers.ts`, add a module-level regex near the others:
```ts
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
```
And a case (before `default:`):
```ts
    case "time":
      if (!("time" in value) || !TIME_RE.test(value.time)) return err("Please enter a valid time");
      return ok;
```
Run: PASS.

- [ ] **Step 5: Icon** — add `Clock` to `field-icon.tsx` import + `ICONS`.

- [ ] **Step 6: Renderer**

In `FieldInput.tsx`, add `case "time": return <TimeInput {...props} />;` and:
```tsx
function TimeInput({ value, onChange, disabled, autoFocus }: FieldInputProps) {
  const v = value && "time" in value ? value.time : "";
  return (
    <input
      type="time"
      autoFocus={autoFocus}
      disabled={disabled}
      value={v}
      onChange={(e) => onChange(e.target.value ? { time: e.target.value } : null)}
      className="rounded-[var(--q-radius)] border-2 bg-transparent p-3 text-lg outline-none"
      style={inputStyle}
    />
  );
}
```

- [ ] **Step 7: Builder settings**

In `QuestionSettings.tsx`:
```tsx
    case "time":
      return (
        <SettingRow label="24-hour clock">
          <Toggle checked={(p.use24Hour as boolean) ?? true} onChange={(v) => setProp({ use24Hour: v } as Partial<FieldProperties>)} />
        </SettingRow>
      );
```
(Add `use24Hour?: boolean;` to the `FieldProperties` interface in `domain.ts`.)

- [ ] **Step 8: Migration** — `pnpm db:generate` (verify `ADD VALUE 'time'`), `pnpm db:migrate`.

- [ ] **Step 9: Typecheck, test, commit**
```bash
git add packages/shared apps/web apps/api/drizzle
git commit -m "feat(fields): add time question type"
```

---

## Task 4: `currency`

**Files:** `constants.ts`, `fields/registry.ts`, `fields/properties.ts`, `fields/answers.ts`, `results/summarize.ts`, `builder/field-icon.tsx`, `renderer/FieldInput.tsx`, `builder/settings/QuestionSettings.tsx`; Test: `answers.test.ts`, `summarize.test.ts`; migration.

- [ ] **Step 1: `FIELD_TYPES`** — add `"currency",` (after `"number"`).

- [ ] **Step 2: Registry meta**
```ts
  currency: {
    type: "currency",
    label: "Currency",
    icon: "DollarSign",
    group: "number_date",
    description: "Collect a monetary amount.",
    collectsAnswer: true,
  },
```

- [ ] **Step 3: Property schema**

In `properties.ts` (import `CURRENCY_CODES` from `../constants`):
```ts
export const currencyProps = z.object({
  currency: z.enum(CURRENCY_CODES).default("USD"),
  decimals: z.union([z.literal(0), z.literal(2)]).default(2),
  min: z.number().nullable().default(null),
  max: z.number().nullable().default(null),
});
```
Add `currency: currencyProps,` to `FIELD_PROPERTY_SCHEMAS`. Add `decimals?: 0 | 2;` to `FieldProperties` in `domain.ts` (and `currency?: string;` already exists there).

- [ ] **Step 4: Validation (test first)**

Add to `answers.test.ts`:
```ts
describe("currency validation", () => {
  const props = { currency: "USD", decimals: 2, min: 0, max: 1000 };
  it("accepts a 2-decimal amount", () => expect(validateAnswer("currency", props, true, { number: 12.5 }).ok).toBe(true));
  it("rejects too many decimals", () => expect(validateAnswer("currency", { ...props, decimals: 0 }, true, { number: 12.5 }).ok).toBe(false));
  it("rejects above max", () => expect(validateAnswer("currency", props, true, { number: 5000 }).ok).toBe(false));
  it("rejects negative", () => expect(validateAnswer("currency", props, true, { number: -1 }).ok).toBe(false));
});
```
Run: FAIL.

In `answers.ts`, add a case:
```ts
    case "currency": {
      if (!("number" in value)) return err("Please enter an amount");
      if (value.number < 0) return err("Amount can't be negative");
      const { min, max } = properties;
      if (min != null && value.number < min) return err(`Must be at least ${min}`);
      if (max != null && value.number > max) return err(`Must be at most ${max}`);
      const decimals = (properties.decimals as number) ?? 2;
      const factor = 10 ** decimals;
      if (Math.abs(value.number * factor - Math.round(value.number * factor)) > 1e-9)
        return err(decimals === 0 ? "Please enter a whole amount" : `Up to ${decimals} decimal places`);
      return ok;
    }
```
Run: PASS.

- [ ] **Step 5: Summary (stat with symbol) — test first**

Add to `summarize.test.ts`:
```ts
describe("currency summary", () => {
  it("produces stat with symbol", () => {
    const r = summarizeField("currency", { currency: "EUR" }, [{ number: 10 }, { number: 20 }]);
    expect(r).toMatchObject({ kind: "stat", average: 15, sum: 30, count: 2, symbol: "€" });
  });
});
```
Run: FAIL.

In `summarize.ts`, import the currency lookup and add a case:
```ts
import { CURRENCIES } from "../constants";
// …
    case "currency": {
      const symbol = CURRENCIES.find((c) => c.code === properties.currency)?.symbol;
      return summarizeStat(values, symbol);
    }
```

- [ ] **Step 6: Icon** — add `DollarSign` to `field-icon.tsx`.

- [ ] **Step 7: Renderer**

In `FieldInput.tsx`, add `case "currency": return <CurrencyInput {...props} />;` and:
```tsx
function CurrencyInput({ field, value, onChange, disabled, autoFocus }: FieldInputProps) {
  const symbol = CURRENCIES.find((c) => c.code === field.properties.currency)?.symbol ?? "$";
  const decimals = (field.properties.decimals as number) ?? 2;
  const v = value && "number" in value ? String(value.number) : "";
  return (
    <div className="flex items-baseline gap-2 text-2xl" style={{ color: "var(--q-question)" }}>
      <span style={{ color: "var(--q-answer)" }}>{symbol}</span>
      <input
        type="number"
        inputMode="decimal"
        autoFocus={autoFocus}
        disabled={disabled}
        value={v}
        min={0}
        step={decimals === 0 ? 1 : 0.01}
        placeholder="0"
        onChange={(e) => onChange(e.target.value === "" ? null : { number: Number(e.target.value) })}
        className={inputClass}
        style={inputStyle}
      />
    </div>
  );
}
```
(Add `import { CURRENCIES } from "@qub/shared";` at the top of `FieldInput.tsx`.)

- [ ] **Step 8: Builder settings**

In `QuestionSettings.tsx` (uses existing `SelectField`/`NumberField`):
```tsx
    case "currency":
      return (
        <div className="space-y-3">
          <SelectField
            label="Currency"
            value={(p.currency as string) ?? "USD"}
            options={CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} (${c.symbol})` }))}
            onChange={(v) => setProp({ currency: v } as Partial<FieldProperties>)}
          />
          <SelectField
            label="Decimals"
            value={String((p.decimals as number) ?? 2)}
            options={[{ value: "2", label: "2 (1.00)" }, { value: "0", label: "0 (whole)" }]}
            onChange={(v) => setProp({ decimals: Number(v) as 0 | 2 } as Partial<FieldProperties>)}
          />
          <NumberField label="Minimum" value={p.min ?? null} onChange={(v) => setProp({ min: v })} />
          <NumberField label="Maximum" value={p.max ?? null} onChange={(v) => setProp({ max: v })} />
        </div>
      );
```
(Add `import { CURRENCIES } from "@qub/shared";` at the top of `QuestionSettings.tsx`.)

- [ ] **Step 9: Migration** — `pnpm db:generate` (verify `ADD VALUE 'currency'`), `pnpm db:migrate`.

- [ ] **Step 10: Typecheck, test, commit**
```bash
git add packages/shared apps/web apps/api/drizzle
git commit -m "feat(fields): add currency question type"
```

---

## Task 5: `address`

**Files:** `constants.ts`, `fields/registry.ts`, `fields/properties.ts`, `fields/answers.ts`, `builder/field-icon.tsx`, `renderer/FieldInput.tsx`, `builder/settings/QuestionSettings.tsx`; Test: `answers.test.ts`; migration. (Summary uses default `text` via `answerToText` from Task 1.)

- [ ] **Step 1: `FIELD_TYPES`** — add `"address",` (after `"website"`, in the contact group region).

- [ ] **Step 2: Registry meta**
```ts
  address: {
    type: "address",
    label: "Address",
    icon: "MapPin",
    group: "contact",
    description: "Collect a postal address.",
    collectsAnswer: true,
  },
```

- [ ] **Step 3: Property schema**

In `properties.ts` (import `COUNTRY_CODES` from `../countries`):
```ts
export const addressProps = z.object({ defaultCountry: z.enum(COUNTRY_CODES).default("US") });
```
Add `address: addressProps,` to `FIELD_PROPERTY_SCHEMAS`. (Using the `COUNTRY_CODES` enum both tightens the type and consumes the export defined in Task 1.)

- [ ] **Step 4: Validation (test first)**

Add to `answers.test.ts`:
```ts
import { COUNTRIES } from "../countries";
describe("address validation", () => {
  const full = { line1: "1 Main St", city: "Austin", state: "TX", postalCode: "78701", country: "US" };
  it("accepts a full address", () => expect(validateAnswer("address", {}, true, { address: full }).ok).toBe(true));
  it("rejects a missing city", () => expect(validateAnswer("address", {}, true, { address: { ...full, city: "" } }).ok).toBe(false));
  it("rejects an unknown country", () => expect(validateAnswer("address", {}, true, { address: { ...full, country: "ZZ" } }).ok).toBe(false));
});
```
Run: FAIL.

In `answers.ts`, import the country codes and add a case:
```ts
import { COUNTRIES } from "../countries";
// …
    case "address": {
      if (!("address" in value)) return err("Please fill in the address");
      const a = value.address;
      if (!a.line1.trim() || !a.city.trim() || !a.postalCode.trim() || !a.country.trim())
        return err("Please complete the required address fields");
      if (!COUNTRIES.some((c) => c.code === a.country)) return err("Please choose a country");
      return ok;
    }
```
Run: PASS.

- [ ] **Step 5: Icon** — add `MapPin` to `field-icon.tsx`.

- [ ] **Step 6: Renderer**

In `FieldInput.tsx`, add `case "address": return <AddressInput {...props} />;` and (import `COUNTRIES`, already importing `CURRENCIES` — combine):
```tsx
function AddressInput({ field, value, onChange, disabled }: FieldInputProps) {
  const a = value && "address" in value ? value.address : null;
  const defaultCountry = (field.properties.defaultCountry as string) ?? "US";
  const cur = a ?? { line1: "", line2: "", city: "", state: "", postalCode: "", country: defaultCountry };
  const set = (patch: Partial<typeof cur>) => onChange({ address: { ...cur, ...patch } });
  const fieldCls = "w-full rounded-[var(--q-radius)] border-2 bg-transparent p-2.5 text-base outline-none";
  return (
    <div className="flex flex-col gap-2" style={inputStyle}>
      <input className={fieldCls} style={inputStyle} placeholder="Address line 1" value={cur.line1} disabled={disabled} onChange={(e) => set({ line1: e.target.value })} />
      <input className={fieldCls} style={inputStyle} placeholder="Address line 2 (optional)" value={cur.line2 ?? ""} disabled={disabled} onChange={(e) => set({ line2: e.target.value })} />
      <div className="grid grid-cols-2 gap-2">
        <input className={fieldCls} style={inputStyle} placeholder="City" value={cur.city} disabled={disabled} onChange={(e) => set({ city: e.target.value })} />
        <input className={fieldCls} style={inputStyle} placeholder="State / Region" value={cur.state} disabled={disabled} onChange={(e) => set({ state: e.target.value })} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input className={fieldCls} style={inputStyle} placeholder="Postal code" value={cur.postalCode} disabled={disabled} onChange={(e) => set({ postalCode: e.target.value })} />
        <select className={fieldCls} style={inputStyle} value={cur.country} disabled={disabled} onChange={(e) => set({ country: e.target.value })}>
          {COUNTRIES.map((c) => (<option key={c.code} value={c.code}>{c.name}</option>))}
        </select>
      </div>
    </div>
  );
}
```
(Update the top import to `import { CURRENCIES, COUNTRIES } from "@qub/shared";`.)

- [ ] **Step 7: Builder settings**
```tsx
    case "address":
      return (
        <SelectField
          label="Default country"
          value={(p.defaultCountry as string) ?? "US"}
          options={COUNTRIES.map((c) => ({ value: c.code, label: c.name }))}
          onChange={(v) => setProp({ defaultCountry: v } as Partial<FieldProperties>)}
        />
      );
```
(Import `COUNTRIES` in `QuestionSettings.tsx`.)

- [ ] **Step 8: Migration** — `pnpm db:generate` (verify `ADD VALUE 'address'`), `pnpm db:migrate`.

- [ ] **Step 9: Typecheck, test, commit**
```bash
git add packages/shared apps/web apps/api/drizzle
git commit -m "feat(fields): add address question type"
```

---

## Task 6: `signature`

**Files:** `constants.ts`, `fields/registry.ts`, `fields/properties.ts`, `fields/answers.ts`, `results/summarize.ts`, `builder/field-icon.tsx`, `renderer/FieldInput.tsx`; Test: `answers.test.ts`; migration. (No builder settings — v1 has none.)

- [ ] **Step 1: `FIELD_TYPES`** — add `"signature",` (after `"legal"`).

- [ ] **Step 2: Registry meta**
```ts
  signature: {
    type: "signature",
    label: "Signature",
    icon: "PenLine",
    group: "legal",
    description: "Capture a drawn signature.",
    collectsAnswer: true,
  },
```

- [ ] **Step 3: Property schema** — `export const signatureProps = z.object({});` and add `signature: signatureProps,` to `FIELD_PROPERTY_SCHEMAS`.

- [ ] **Step 4: Validation (test first)**

Add to `answers.test.ts`:
```ts
describe("signature validation", () => {
  it("accepts an upload ref", () => expect(validateAnswer("signature", {}, true, { fileUrl: "/u/x.png", fileName: "sig.png", sizeBytes: 100 }).ok).toBe(true));
  it("rejects when empty+required", () => expect(validateAnswer("signature", {}, true, null).ok).toBe(false));
});
```
Run: FAIL.

In `answers.ts`, add a case:
```ts
    case "signature":
      if (!("fileUrl" in value)) return err("Please add your signature");
      return ok;
```
Run: PASS.

- [ ] **Step 5: Summary (file)**

In `summarize.ts`, add a case (reuse `summarizeFile`):
```ts
    case "signature":
      return summarizeFile(values);
```

- [ ] **Step 6: Icon** — add `PenLine` to `field-icon.tsx`.

- [ ] **Step 7: Renderer (canvas → upload)**

In `FieldInput.tsx`, add `case "signature": return <SignatureInput {...props} />;` and a component that draws on a `<canvas>` with pointer events, a Clear button, and on pointer-up exports the canvas to a PNG `Blob` and uploads it via the existing `uploadFile` (already imported at the top of the file):
```tsx
function SignatureInput({ value, onChange, disabled }: FieldInputProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const drawing = React.useRef(false);
  const dirty = React.useRef(false);
  const [uploading, setUploading] = React.useState(false);
  const current = value && "fileUrl" in value ? value : null;

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    drawing.current = true;
    const ctx = canvasRef.current!.getContext("2d")!;
    const { x, y } = pos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = canvasRef.current!.getContext("2d")!;
    const { x, y } = pos(e);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#111";
    ctx.lineTo(x, y);
    ctx.stroke();
    dirty.current = true;
  }
  async function end() {
    if (!drawing.current) return;
    drawing.current = false;
    if (!dirty.current) return;
    const blob: Blob | null = await new Promise((res) => canvasRef.current!.toBlob(res, "image/png"));
    if (!blob) return;
    setUploading(true);
    try {
      const file = new File([blob], "signature.png", { type: "image/png" });
      const result = await uploadFile(file);
      onChange({ fileUrl: result.url, fileName: result.fileName, sizeBytes: result.sizeBytes });
    } finally {
      setUploading(false);
    }
  }
  function clear() {
    const c = canvasRef.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    dirty.current = false;
    onChange(null);
  }
  return (
    <div className="w-full">
      <canvas
        ref={canvasRef}
        width={480}
        height={180}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
        className="w-full touch-none rounded-[var(--q-radius)] border-2 bg-white"
        style={{ borderColor: "var(--q-answer)" }}
      />
      <div className="mt-2 flex items-center gap-3 text-sm">
        <button type="button" onClick={clear} disabled={disabled} style={{ color: "var(--q-answer)" }}>Clear</button>
        {uploading ? <span className="opacity-70">Saving…</span> : current ? <span className="opacity-70">Saved ✓</span> : null}
      </div>
    </div>
  );
}
```

- [ ] **Step 8: Migration** — `pnpm db:generate` (verify `ADD VALUE 'signature'`), `pnpm db:migrate`.

- [ ] **Step 9: Typecheck, test, commit**
```bash
git add packages/shared apps/web apps/api/drizzle
git commit -m "feat(fields): add signature question type"
```

---

## Task 7: Manual end-to-end verification

**Files:** none (verification only).

- [ ] **Step 1: Full check**

Run: `cd packages/shared && pnpm test` → all green.
Run from repo root: `pnpm -r typecheck` → all packages Done.

- [ ] **Step 2: Run the app**

Ensure Postgres is up and migrated. Start the API and web (`pnpm dev`), log in with the demo account (`demo@qubforms.test` / `QubForms123`).

- [ ] **Step 3: Build a form with all five types**

In the builder, add one of each new type (slider, time, currency, address, signature). Confirm: each appears in the Add-Content menu with its icon; each type's builder settings render and persist (slider min/max/step + labels; time 24h toggle; currency selector + decimals; address default country; signature has none).

- [ ] **Step 4: Fill + submit as a respondent**

Open the public form. Confirm each input works: slider drags and shows the value; time picker accepts a time; currency shows the symbol and accepts an amount; address sub-fields + country dropdown; signature draws on the canvas and uploads (the "Saved ✓" appears). Submit.

- [ ] **Step 5: Check results**

Open Results → Summary. Confirm: slider + currency show the `stat` block (avg/min/max/sum/count); time + address show as text samples; signature shows the uploaded image link. Confirm the Responses table renders each answer (via `answerToText`) and a CSV export includes them.

- [ ] **Step 6: Final commit (if any verification fixes were needed)**

If Steps 3–5 surfaced fixes, commit them with a descriptive message. Otherwise nothing to commit — the feature is complete.

---

## Self-Review Notes (for the implementer)

- **Spec coverage:** all five types (Tasks 2–6), each with registry/props/validation/renderer/settings/summary + migration; `CURRENCIES`/`COUNTRIES` (Task 1); new `AnswerValue` members + `AddressValue` (Task 1); `answerToText` for time/address (Task 1); the `"stat"` summary kind + SummaryView branch (Task 1); Vitest in `packages/shared` (Task 1); manual UI verification (Task 7).
- **`FieldProperties` additions:** `step?`, `use24Hour?`, `decimals?` are added to the `domain.ts` interface in the tasks that first use them (slider, time, currency). `currency?`, `min?`, `max?`, `labels?` already exist.
- **Green-build discipline:** Task 1 adds the `"stat"` member AND its SummaryView branch together (the only exhaustive switch). Per-type tasks add the `FIELD_TYPES` entry together with the required registry meta + property schema (the `Record<FieldType,…>` constraints + runtime guard), so the build never breaks between tasks.
- **Migrations** are additive `ALTER TYPE … ADD VALUE` per type; each task verifies the generated SQL before applying.
