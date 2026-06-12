import { z } from "zod";
import { CURRENCY_CODES, FIELD_TYPES, RATING_ICONS, type FieldType } from "../constants";
import { COUNTRY_CODES } from "../countries";

/**
 * Per-type field `properties` schemas (spec §5.1). Each field type owns a Zod
 * schema validated identically in the builder (UX) and the API (authoritative).
 * The API re-validates every submitted answer against the field's properties.
 */

export const choiceSchema = z.object({
  id: z.string().min(1),
  label: z.string().default(""),
  imageUrl: z.string().url().nullable().optional(),
});
export type Choice = z.infer<typeof choiceSchema>;

const labelsSchema = z.object({
  left: z.string().max(60).default(""),
  center: z.string().max(60).default(""),
  right: z.string().max(60).default(""),
});

export const multipleChoiceProps = z.object({
  choices: z.array(choiceSchema).min(1).default([]),
  allowMultiple: z.boolean().default(false),
  randomize: z.boolean().default(false),
  allowOther: z.boolean().default(false),
  /** "supersize" picture grid vs vertical list. */
  layout: z.enum(["list", "grid"]).default("list"),
});

export const pictureChoiceProps = z.object({
  choices: z.array(choiceSchema).min(1).default([]),
  allowMultiple: z.boolean().default(false),
  randomize: z.boolean().default(false),
  showLabels: z.boolean().default(true),
  superSize: z.boolean().default(false),
});

export const yesNoProps = z.object({});

export const dropdownProps = z.object({
  choices: z.array(choiceSchema).min(1).default([]),
  alphabetize: z.boolean().default(false),
});

export const shortTextProps = z.object({
  maxChars: z.number().int().positive().max(1000).nullable().default(null),
});

export const longTextProps = z.object({
  maxChars: z.number().int().positive().max(5000).nullable().default(null),
});

export const emailProps = z.object({});

export const phoneProps = z.object({
  defaultCountry: z.string().length(2).default("US"),
});

export const numberProps = z.object({
  min: z.number().nullable().default(null),
  max: z.number().nullable().default(null),
});

export const currencyProps = z.object({
  currency: z.enum(CURRENCY_CODES).default("USD"),
  decimals: z.union([z.literal(0), z.literal(2)]).default(2),
  min: z.number().nullable().default(null),
  max: z.number().nullable().default(null),
});

export const dateProps = z.object({
  format: z.enum(["DDMMYYYY", "MMDDYYYY", "YYYYMMDD"]).default("MMDDYYYY"),
  separator: z.enum(["/", "-", "."]).default("/"),
});

export const ratingProps = z.object({
  steps: z.number().int().min(2).max(10).default(5),
  icon: z.enum(RATING_ICONS).default("star"),
});

export const opinionScaleProps = z.object({
  steps: z.number().int().min(2).max(11).default(11),
  startAtOne: z.boolean().default(false),
  labels: labelsSchema.default({ left: "", center: "", right: "" }),
});

export const sliderProps = z.object({
  min: z.number().default(0),
  max: z.number().default(100),
  step: z.number().positive().default(1),
  labels: z
    .object({ left: z.string().max(60).default(""), right: z.string().max(60).default("") })
    .default({ left: "", right: "" }),
});

export const timeProps = z.object({ use24Hour: z.boolean().default(true) });

export const npsProps = z.object({});

export const rankingProps = z.object({
  choices: z.array(choiceSchema).min(2).default([]),
});

export const matrixProps = z.object({
  rows: z.array(choiceSchema).min(1).default([]),
  columns: z.array(choiceSchema).min(1).default([]),
  allowMultiplePerRow: z.boolean().default(false),
});

export const fileUploadProps = z.object({
  acceptedFileTypes: z.array(z.string()).default([]),
  maxFileSizeMb: z.number().int().min(1).max(100).default(10),
});

export const websiteProps = z.object({});

export const addressProps = z.object({ defaultCountry: z.enum(COUNTRY_CODES).default("US") });

export const legalProps = z.object({
  acceptLabel: z.string().max(60).default("I accept"),
  declineLabel: z.string().max(60).default("I don't accept"),
});

export const signatureProps = z.object({});

export const statementProps = z.object({
  buttonText: z.string().max(60).default("Continue"),
  showQuotationMark: z.boolean().default(true),
});

export const questionGroupProps = z.object({
  buttonText: z.string().max(60).default("Continue"),
});

/** Map of field type → properties schema. */
export const FIELD_PROPERTY_SCHEMAS = {
  multiple_choice: multipleChoiceProps,
  picture_choice: pictureChoiceProps,
  yes_no: yesNoProps,
  dropdown: dropdownProps,
  short_text: shortTextProps,
  long_text: longTextProps,
  email: emailProps,
  phone: phoneProps,
  number: numberProps,
  currency: currencyProps,
  date: dateProps,
  time: timeProps,
  rating: ratingProps,
  opinion_scale: opinionScaleProps,
  slider: sliderProps,
  nps: npsProps,
  ranking: rankingProps,
  matrix: matrixProps,
  file_upload: fileUploadProps,
  website: websiteProps,
  address: addressProps,
  legal: legalProps,
  signature: signatureProps,
  statement: statementProps,
  question_group: questionGroupProps,
} satisfies Record<FieldType, z.ZodTypeAny>;

export type FieldPropertiesMap = {
  [K in FieldType]: z.infer<(typeof FIELD_PROPERTY_SCHEMAS)[K]>;
};

/** Validate+coerce raw properties for a given field type. */
export function parseFieldProperties<T extends FieldType>(
  type: T,
  raw: unknown,
): FieldPropertiesMap[T] {
  return FIELD_PROPERTY_SCHEMAS[type].parse(raw) as FieldPropertiesMap[T];
}

/** Default properties for a freshly created field of each type. */
export function defaultProperties<T extends FieldType>(type: T): FieldPropertiesMap[T] {
  // Parsing an empty object applies every schema default. Types that require
  // non-empty arrays (choices/rows) get seeded below.
  const base = FIELD_PROPERTY_SCHEMAS[type].safeParse({});
  const value = base.success ? base.data : {};
  return seedRequiredCollections(type, value as Record<string, unknown>) as FieldPropertiesMap[T];
}

let choiceCounter = 0;
const nextChoiceId = () => `c_${Date.now().toString(36)}_${(choiceCounter++).toString(36)}`;
const choice = (label: string): Choice => ({ id: nextChoiceId(), label });

function seedRequiredCollections(type: FieldType, value: Record<string, unknown>) {
  switch (type) {
    case "multiple_choice":
    case "dropdown":
      return { ...value, choices: [choice("Choice 1"), choice("Choice 2"), choice("Choice 3")] };
    case "picture_choice":
      return { ...value, choices: [choice("Option 1"), choice("Option 2")] };
    case "ranking":
      return { ...value, choices: [choice("Item 1"), choice("Item 2"), choice("Item 3")] };
    case "matrix":
      return {
        ...value,
        rows: [choice("Row 1"), choice("Row 2")],
        columns: [choice("Column 1"), choice("Column 2")],
      };
    default:
      return value;
  }
}

export { nextChoiceId };

if (FIELD_TYPES.length !== Object.keys(FIELD_PROPERTY_SCHEMAS).length) {
  throw new Error("FIELD_PROPERTY_SCHEMAS is missing a field type");
}
