import { z } from "zod";
import {
  FIELD_SIZES,
  FONT_FAMILIES,
  THEME_ALIGNMENTS,
  THEME_ARTWORK_INTENSITIES,
  THEME_ARTWORK_PLACEMENTS,
  THEME_ARTWORK_STYLES,
  THEME_BACKGROUND_STYLES,
  THEME_BORDER_STYLES,
  THEME_BUTTON_STYLES,
  THEME_CHOICE_STYLES,
  THEME_MOTION_STYLES,
  THEME_SHADOW_STYLES,
  THEME_SPACING_STYLES,
  THEME_SURFACE_STYLES,
} from "../constants";
import type { ThemeAppearance } from "../domain";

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

export const DEFAULT_THEME_APPEARANCE: ThemeAppearance = {
  backgroundStyle: "solid",
  surfaceStyle: "open",
  choiceStyle: "outline",
  buttonStyle: "solid",
  borderStyle: "thin",
  shadowStyle: "none",
  spacing: "balanced",
  motion: "subtle",
  artworkStyle: "none",
  artworkPlacement: "top-right",
  artworkIntensity: "balanced",
};

export const themeAppearanceSchema = z.object({
  backgroundStyle: z.enum(THEME_BACKGROUND_STYLES).default("solid"),
  surfaceStyle: z.enum(THEME_SURFACE_STYLES).default("open"),
  choiceStyle: z.enum(THEME_CHOICE_STYLES).default("outline"),
  buttonStyle: z.enum(THEME_BUTTON_STYLES).default("solid"),
  borderStyle: z.enum(THEME_BORDER_STYLES).default("thin"),
  shadowStyle: z.enum(THEME_SHADOW_STYLES).default("none"),
  spacing: z.enum(THEME_SPACING_STYLES).default("balanced"),
  motion: z.enum(THEME_MOTION_STYLES).default("subtle"),
  artworkStyle: z.enum(THEME_ARTWORK_STYLES).default("none"),
  artworkPlacement: z.enum(THEME_ARTWORK_PLACEMENTS).default("top-right"),
  artworkIntensity: z.enum(THEME_ARTWORK_INTENSITIES).default("balanced"),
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
  appearance: themeAppearanceSchema.default(DEFAULT_THEME_APPEARANCE),
});
export type CreateThemeInput = z.infer<typeof createThemeSchema>;

export const updateThemeSchema = createThemeSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });
export type UpdateThemeInput = z.infer<typeof updateThemeSchema>;
