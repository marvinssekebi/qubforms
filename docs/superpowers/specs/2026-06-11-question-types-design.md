# Five New Question Types — Design

**Date:** 2026-06-11
**Status:** Approved (pre-implementation)
**Branch:** `feature/question-types` (off `main`)

## Summary

Add five native question types to the form platform: **slider, time, currency,
address, signature**. Each follows the existing field-type vertical-slice pattern
(registry meta → Zod property schema → answer shape + validation → renderer input →
builder settings → results summary), plus one additive `field_type` enum migration.

Payment and Scheduling were explicitly deferred to their own future specs — they are
external-integration subsystems, not field-type slices.

## Decisions (settled during brainstorming)

| Question | Decision |
| --- | --- |
| Which types now | slider, time, currency, address, signature (5 native) |
| Payment / Scheduling | Deferred — separate future projects each |
| Signature storage | Reuse the upload pipeline (`uploadFile()`); answer = upload reference |
| Address shape | Fixed 5-part compound + country dropdown |
| Currency | Creator-fixed currency; answer is a plain `number` (amount) |
| Abstraction | None — five independent slices (Approach 1); no composite framework yet |
| Summary for slider/currency | New `SummaryData` kind `"stat"` (avg/min/max/sum/count) |
| Summary for time/address | Reuse `"text"` kind |
| Summary for signature | Reuse `"file"` kind |
| Testing | Vitest in `packages/shared` for pure logic; manual app check for UI |
| Branch | `feature/question-types` off `main` |

## Out of scope (v1 / YAGNI)

- Payment and Scheduling field types.
- A generic composite/sub-field framework (address is the only compound type now).
- Respondent-selectable currency (creator fixes it).
- Time min/max range validation; signature pen-color config.
- Component-test harness for the renderer (manual verification instead).

## Roster & answer shapes

Five new entries in `FIELD_TYPES` (`packages/shared/src/constants.ts`), each in an
existing field group:

| Type | Group | Icon (lucide) | Answer shape |
| --- | --- | --- | --- |
| `slider` | rating | `SlidersHorizontal` | `{ number }` (reused) |
| `time` | number_date | `Clock` | `{ time: string }` (new, `"HH:mm"`) |
| `currency` | number_date | `DollarSign` | `{ number }` (reused — amount) |
| `address` | contact | `MapPin` | `{ address: AddressValue }` (new compound) |
| `signature` | legal | `PenLine` | `{ fileUrl, fileName, sizeBytes }` (reused upload ref) |

All five are `collectsAnswer: true`.

Two new `AnswerValue` members in `packages/shared/src/domain.ts`:

```ts
| { time: string }                 // "HH:mm" (24h canonical storage)
| { address: AddressValue }

interface AddressValue {
  line1: string;
  line2?: string;
  city: string;
  state: string;        // state / region / province
  postalCode: string;
  country: string;      // ISO-3166 alpha-2, e.g. "US"
}
```

## Property schemas & constants

New Zod schemas in `packages/shared/src/fields/properties.ts`, added to
`FIELD_PROPERTY_SCHEMAS` (the runtime guard at the bottom of the file enforces that
every `FIELD_TYPES` entry has a schema):

```ts
sliderProps    = { min: number=0, max: number=100, step: number=1, labels: {left,right} } // reuses labelsSchema
timeProps      = { use24Hour: boolean=true }            // storage always "HH:mm"; display hint only
currencyProps  = { currency: enum(CURRENCIES)="USD", decimals: (0|2)=2, min: number|null, max: number|null }
addressProps   = { defaultCountry: string(len 2)="US" } // preselects the country dropdown
signatureProps = {}                                     // no config in v1
```

`seedRequiredCollections` is untouched (none of these need pre-seeded arrays).

Two new constants:

- `CURRENCIES` — curated ISO-4217 list with display symbols, e.g.
  `USD $, EUR €, GBP £, CAD $, AUD $, JPY ¥, CHF, INR ₹, BRL R$, MXN $`. Added to
  `constants.ts`. Drives the currency enum + symbol rendering. Easy to extend.
- `COUNTRIES` — ISO-3166 alpha-2 `{ code, name }` list for the address dropdown, in a
  new file `packages/shared/src/countries.ts` (≈250 static entries; isolated to keep
  `constants.ts` lean). Re-exported from the package barrel.

## Validation

In `packages/shared/src/fields/answers.ts` (`validateAnswer`, the authoritative
server-side check, mirrored in the builder):

- `slider` → `{ number }` within `[min, max]`, on a `step` boundary.
- `time` → `{ time }` matching `^([01]\d|2[0-3]):[0-5]\d$`.
- `currency` → `{ number }` ≥ 0, within `[min, max]`, decimal places ≤ `decimals`.
- `address` → `{ address }` with required `line1`, `city`, `postalCode`, `country`
  present (line2 + state optional); `country` ∈ `COUNTRIES`.
- `signature` → `{ fileUrl }` present (same upload-reference shape/path as `file_upload`).

## Renderer & builder

Each type adds a `case` to the `switch` in `apps/web/src/renderer/FieldInput.tsx`
and a small component; builder settings go in
`apps/web/src/features/builder/settings/QuestionSettings.tsx`. Native HTML controls
throughout (no component libraries).

- `slider` → `SliderInput`: native `<input type="range">` (min/max/step), live value,
  left/right labels. Emits `{ number }`.
- `time` → `TimeInput`: native `<input type="time">`. Emits `{ time: "HH:mm" }`.
- `currency` → `CurrencyInput`: `<input type="number">` (reuses NumberInput styling)
  prefixed with the symbol from `CURRENCIES`, `step` from `decimals`. Emits `{ number }`.
- `address` → `AddressInput`: stacked native inputs (line1, line2, city, state,
  postalCode) + a country `<select>` from `COUNTRIES`; updates merge into the compound
  object. Emits `{ address }`.
- `signature` → `SignatureInput`: a `<canvas>` capturing pointer/touch strokes with a
  "Clear" button; on commit it renders to a PNG `Blob` and runs through the existing
  `uploadFile()` (the same call `FileInput` uses). Emits `{ fileUrl, fileName, sizeBytes }`.

Builder settings: slider → min/max/step + labels; time → 24-hour toggle; currency →
currency `<select>` + decimals; address → default-country `<select>`; signature → none.

## Results, recall & export

`answerToText()` (`packages/shared/src/logic/recall.ts`) gets two cases — this single
function feeds recall/piping (`@ref`), the text summary, and CSV export:

- `{ time }` → `"14:30"` (12h-formatted when the field is 12-hour).
- `{ address }` → `"line1, line2, city, state postalCode, country"` (empty parts omitted).

`summarizeField()` (`packages/shared/src/results/summarize.ts`):

- `slider`, `currency` → new `SummaryData` kind **`"stat"`** = `{ average, min, max, sum, count }`
  (currency carries its symbol for display). One new member on the `SummaryData` union in
  `packages/shared/src/results/types.ts`, and one matching branch in
  `apps/web/src/features/results/SummaryView.tsx` (a compact stat block).
- `time`, `address` → reuse `"text"` (sample list via `answerToText`).
- `signature` → reuse `"file"` (`summarizeFile` already handles the `fileUrl` shape).

## Database migration

`field_type` is a pg enum derived from `FIELD_TYPES`. `pnpm db:generate` emits
`ALTER TYPE "field_type" ADD VALUE '<type>'` for each of the five. The plan verifies the
generated SQL is purely additive (no enum recreation or data loss) before `pnpm db:migrate`.

## Testing & verification

- **Vitest in `packages/shared`** (new; the package has no tests today). Per new type:
  prop-schema defaults parse; `validateAnswer` accept + reject cases (time regex, slider
  step/range, currency decimals, address required sub-fields); the `"stat"` summary math;
  `answerToText` for time/address.
- **Manual app verification:** run the app, build one form containing all five fields,
  confirm each renderer input works, signature uploads, and the results Summary renders
  the `stat`/text/file aggregates.

## Build order

One slice per task, low→high cost:

1. Constants + registry meta + `AnswerValue` members + `CURRENCIES`/`COUNTRIES` + enum migration + Vitest setup.
2. `slider`
3. `time`
4. `currency`
5. `address`
6. `signature`
7. Manual end-to-end app verification.

## Files touched (anticipated)

**New:**
- `packages/shared/src/countries.ts` (COUNTRIES list)
- `packages/shared/src/fields/*.test.ts` (Vitest: properties/validation/summary/recall)
- `packages/shared/vitest.config.ts`

**Modified:**
- `packages/shared/src/constants.ts` (FIELD_TYPES, CURRENCIES)
- `packages/shared/src/domain.ts` (AnswerValue + AddressValue)
- `packages/shared/src/fields/registry.ts` (5 FieldTypeMeta entries)
- `packages/shared/src/fields/properties.ts` (5 prop schemas + map)
- `packages/shared/src/fields/answers.ts` (5 validation cases)
- `packages/shared/src/logic/recall.ts` (answerToText: time, address)
- `packages/shared/src/results/types.ts` (SummaryData "stat" member)
- `packages/shared/src/results/summarize.ts` (5 summary cases)
- `packages/shared/package.json` (Vitest + test script)
- `apps/web/src/renderer/FieldInput.tsx` (5 input components + switch cases)
- `apps/web/src/features/builder/settings/QuestionSettings.tsx` (5 settings blocks)
- `apps/web/src/features/builder/field-icon.tsx` (import + add the 5 new lucide icons to the `ICONS` map: `SlidersHorizontal`, `Clock`, `DollarSign`, `MapPin`, `PenLine`)
- `apps/web/src/features/results/SummaryView.tsx` ("stat" render branch)
- new Drizzle migration (generated)
