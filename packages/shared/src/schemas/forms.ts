import { z } from "zod";
import { FIELD_TYPES } from "../constants";
import { formSettingsSchema } from "./form-settings";

/** Attachment editor schema (shared by fields + screens). */
export const attachmentSchema = z.object({
  kind: z.enum(["image", "video"]),
  url: z.string().url(),
  layout: z.enum(["stack", "float-left", "float-right", "split", "wallpaper"]),
  brightness: z.number().min(-100).max(100).optional(),
});

/* ----------------------------- Forms ----------------------------- */

export const createFormSchema = z.object({
  title: z.string().trim().min(1).max(200).default("Untitled form"),
  /** Optional: clone from a template/existing form. */
  fromFormId: z.string().uuid().optional(),
});
export type CreateFormInput = z.infer<typeof createFormSchema>;

export const updateFormSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    settings: formSettingsSchema.partial().optional(),
    themeId: z.string().uuid().nullable().optional(),
    closeAt: z.string().datetime().nullable().optional(),
    responseLimit: z.number().int().positive().nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });
export type UpdateFormInput = z.infer<typeof updateFormSchema>;

/* ----------------------------- Fields ----------------------------- */

export const createFieldSchema = z.object({
  type: z.enum(FIELD_TYPES),
  title: z.string().max(2000).optional(),
  /** Insert after this field id (null/omitted = append to end). */
  afterFieldId: z.string().uuid().nullable().optional(),
});
export type CreateFieldInput = z.infer<typeof createFieldSchema>;

export const updateFieldSchema = z
  .object({
    title: z.string().max(2000).optional(),
    description: z.string().max(2000).nullable().optional(),
    required: z.boolean().optional(),
    // Validated against the field's type-specific schema server-side.
    properties: z.record(z.unknown()).optional(),
    attachment: attachmentSchema.nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });
export type UpdateFieldInput = z.infer<typeof updateFieldSchema>;

export const reorderFieldSchema = z.object({
  /** Field id that should come immediately before the moved field (null = first). */
  afterFieldId: z.string().uuid().nullable(),
});
export type ReorderFieldInput = z.infer<typeof reorderFieldSchema>;

/* ------------------------- Welcome / Endings ------------------------- */

export const welcomeScreenSchema = z.object({
  title: z.string().max(2000).optional(),
  description: z.string().max(2000).nullable().optional(),
  buttonText: z.string().max(60).optional(),
  attachment: attachmentSchema.nullable().optional(),
});
export type WelcomeScreenInput = z.infer<typeof welcomeScreenSchema>;

export const endingScreenSchema = z.object({
  title: z.string().max(2000).optional(),
  description: z.string().max(2000).nullable().optional(),
  buttonText: z.string().max(60).optional(),
  attachment: attachmentSchema.nullable().optional(),
  properties: z
    .object({
      showButton: z.boolean().default(true),
      buttonLink: z.string().url().nullable().default(null),
      shareIcons: z.boolean().default(false),
      autoRedirectSeconds: z.number().int().min(0).max(60).nullable().default(null),
    })
    .partial()
    .optional(),
});
export type EndingScreenInput = z.infer<typeof endingScreenSchema>;
