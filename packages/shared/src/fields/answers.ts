import { z } from "zod";
import type { FieldType } from "../constants";
import { COUNTRIES } from "../countries";
import type { AnswerValue, FieldProperties } from "../domain";

/**
 * Per-type answer value schemas (spec §5.1). The renderer validates for UX and
 * the API re-validates every submitted answer against the field's type AND its
 * properties — client validation is never trusted.
 */
export const answerValueSchema = z.union([
  z.object({ text: z.string() }),
  z.object({ number: z.number() }),
  z.object({ boolean: z.boolean() }),
  z.object({ choices: z.object({ labels: z.array(z.string()), other: z.string().optional() }) }),
  z.object({ date: z.string() }),
  z.object({ email: z.string() }),
  z.object({ url: z.string() }),
  z.object({ phone: z.string() }),
  z.object({ fileUrl: z.string(), fileName: z.string(), sizeBytes: z.number() }),
  z.object({ ranking: z.array(z.string()) }),
  z.object({ matrix: z.record(z.string()) }),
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
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\/[^\s.]+\.\S+$/i;
const PHONE_RE = /^\+?[0-9\s\-().]{6,20}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface ValidationOk {
  ok: true;
}
export interface ValidationError {
  ok: false;
  message: string;
}
export type ValidationResult = ValidationOk | ValidationError;

const ok: ValidationOk = { ok: true };
const err = (message: string): ValidationError => ({ ok: false, message });

function isEmpty(value: AnswerValue | null): boolean {
  if (value == null) return true;
  if ("text" in value) return value.text.trim() === "";
  if ("email" in value) return value.email.trim() === "";
  if ("url" in value) return value.url.trim() === "";
  if ("phone" in value) return value.phone.trim() === "";
  if ("choices" in value) return value.choices.labels.length === 0 && !value.choices.other;
  if ("matrix" in value) return Object.keys(value.matrix).length === 0;
  if ("ranking" in value) return value.ranking.length === 0;
  if ("fileUrl" in value) return !value.fileName;
  if ("time" in value) return value.time.trim() === "";
  if ("address" in value) return value.address.line1.trim() === "";
  return false; // number / boolean / date are non-empty when present
}

/**
 * Validate an answer against a field's type and properties. Returns a friendly,
 * Typeform-style message on failure (spec §5.2). `collectsAnswer === false`
 * fields (statement/group) always pass.
 */
export function validateAnswer(
  type: FieldType,
  properties: FieldProperties,
  required: boolean,
  value: AnswerValue | null,
): ValidationResult {
  const empty = isEmpty(value);
  if (empty) {
    if (required && type !== "statement" && type !== "question_group") {
      return err("Please fill this in");
    }
    return ok;
  }
  if (value == null) return ok;

  switch (type) {
    case "email":
      if (!("email" in value) || !EMAIL_RE.test(value.email))
        return err("Hmm… that email doesn't look right");
      return ok;
    case "website":
      if (!("url" in value) || !URL_RE.test(value.url))
        return err("Please enter a valid URL (starting with http)");
      return ok;
    case "phone":
      if (!("phone" in value) || !PHONE_RE.test(value.phone))
        return err("Please enter a valid phone number");
      return ok;
    case "number": {
      if (!("number" in value)) return err("Please enter a number");
      const { min, max } = properties;
      if (min != null && value.number < min) return err(`Must be at least ${min}`);
      if (max != null && value.number > max) return err(`Must be at most ${max}`);
      return ok;
    }
    case "currency": {
      if (!("number" in value)) return err("Please enter an amount");
      if (value.number < 0) return err("Amount can't be negative");
      const { min, max } = properties;
      if (min != null && value.number < min) return err(`Must be at least ${min}`);
      if (max != null && value.number > max) return err(`Must be at most ${max}`);
      const decimals = properties.decimals ?? 2;
      const factor = 10 ** decimals;
      if (Math.abs(value.number * factor - Math.round(value.number * factor)) > 1e-9)
        return err(decimals === 0 ? "Please enter a whole amount" : `Up to ${decimals} decimal places`);
      return ok;
    }
    case "short_text":
    case "long_text": {
      if (!("text" in value)) return err("Please fill this in");
      if (properties.maxChars != null && value.text.length > properties.maxChars)
        return err(`Keep it under ${properties.maxChars} characters`);
      return ok;
    }
    case "multiple_choice":
    case "picture_choice": {
      if (!("choices" in value)) return err("Please choose an option");
      if (!properties.allowMultiple && value.choices.labels.length > 1)
        return err("Please choose only one option");
      return ok;
    }
    case "dropdown":
      if (!("choices" in value) || value.choices.labels.length !== 1)
        return err("Please select an option");
      return ok;
    case "ranking": {
      if (!("ranking" in value)) return err("Please rank the items");
      const expected = (properties.choices ?? []).length;
      if (value.ranking.length !== expected) return err("Please rank all items");
      return ok;
    }
    case "matrix": {
      if (!("matrix" in value)) return err("Please complete the matrix");
      if (required) {
        const rows = properties.rows ?? [];
        const answered = Object.keys(value.matrix).length;
        if (answered < rows.length) return err("Please answer every row");
      }
      return ok;
    }
    case "rating":
    case "opinion_scale":
    case "nps":
      if (!("number" in value)) return err("Please pick a value");
      return ok;
    case "slider": {
      if (!("number" in value)) return err("Please pick a value");
      const min = properties.min ?? 0;
      const max = properties.max ?? 100;
      const step = properties.step ?? 1;
      if (value.number < min || value.number > max) return err(`Must be between ${min} and ${max}`);
      if (step > 0 && Math.abs((value.number - min) % step) > 1e-9) return err(`Must be in steps of ${step}`);
      return ok;
    }
    case "yes_no":
    case "legal":
      if (!("boolean" in value)) return err("Please choose an option");
      return ok;
    case "date":
      if (!("date" in value) || Number.isNaN(Date.parse(value.date)))
        return err("Please enter a valid date");
      return ok;
    case "time":
      if (!("time" in value) || !TIME_RE.test(value.time)) return err("Please enter a valid time");
      return ok;
    case "file_upload":
      if (!("fileUrl" in value)) return err("Please upload a file");
      return ok;
    case "signature":
      if (!("fileUrl" in value)) return err("Please add your signature");
      return ok;
    case "address": {
      if (!("address" in value)) return err("Please fill in the address");
      const a = value.address;
      if (!a.line1.trim() || !a.city.trim() || !a.postalCode.trim() || !a.country.trim())
        return err("Please complete the required address fields");
      if (!COUNTRIES.some((c) => c.code === a.country)) return err("Please choose a country");
      return ok;
    }
    default:
      return ok;
  }
}
