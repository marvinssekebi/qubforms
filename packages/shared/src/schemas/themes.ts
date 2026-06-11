import { z } from "zod";
import { FONT_FAMILIES, THEME_ALIGNMENTS, FIELD_SIZES } from "../constants";

/** 3- or 6-digit hex color, e.g. "#fff" or "#4f46e5". */
const hexColor = z
  .string()
  .regex(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i, "Must be a hex color like #4f46e5");

export const themeColorsSchema = z.object({
  question: hexColor,
  answer: hexColor,
  button: hexColor,
  buttonText: hexColor,
  background: hexColor,
});

export const createThemeSchema = z.object({
  name: z.string().trim().min(1).max(60),
  fontFamily: z.enum(FONT_FAMILIES).default("Inter"),
  colors: themeColorsSchema,
  alignment: z.enum(THEME_ALIGNMENTS).default("center"),
  fieldSize: z.enum(FIELD_SIZES).default("md"),
  cornerRadius: z.number().int().min(0).max(32).default(8),
  backgroundImageUrl: z.string().url().nullable().default(null),
  backgroundBrightness: z.number().int().min(-100).max(100).default(0),
});
export type CreateThemeInput = z.infer<typeof createThemeSchema>;

export const updateThemeSchema = createThemeSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });
export type UpdateThemeInput = z.infer<typeof updateThemeSchema>;
