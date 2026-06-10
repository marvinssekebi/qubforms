import { z } from "zod";

/** Webhook & hidden-field request schemas (spec §3, §5.5, §4.7 share/connect). */

export const createWebhookSchema = z.object({
  url: z.string().url(),
  enabled: z.boolean().default(true),
});
export type CreateWebhookInput = z.infer<typeof createWebhookSchema>;

export const updateWebhookSchema = z
  .object({
    url: z.string().url().optional(),
    enabled: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });
export type UpdateWebhookInput = z.infer<typeof updateWebhookSchema>;

// Hidden-field names become query-string keys (`/to/slug?source=xxx`), so keep
// them to a URL-safe charset.
export const createHiddenFieldSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^[a-zA-Z0-9_-]+$/, "Use letters, numbers, hyphens and underscores."),
});
export type CreateHiddenFieldInput = z.infer<typeof createHiddenFieldSchema>;
