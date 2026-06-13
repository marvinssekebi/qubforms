import { z } from "zod";
import { FORM_DIGEST_CADENCES, PROGRESS_STYLES } from "../constants";

/**
 * The `forms.settings` jsonb shape (spec §3).
 *
 * `showQubFormsBranding` is the branding control: when true (the default) the
 * public renderer shows the "Powered by Qub-Forms" badge. Creators can hide it,
 * but the platform treats the on-state as the default to keep attribution.
 */
export const respondentNotificationSchema = z.object({
  enabled: z.boolean().default(false),
  /** ref of an Email-type field to send to. */
  toFieldId: z.string().nullable().default(null),
  subject: z.string().max(200).default(""),
  body: z.string().max(5000).default(""),
});
export type RespondentNotification = z.infer<typeof respondentNotificationSchema>;

export const formSettingsSchema = z.object({
  showProgressBar: z.boolean().default(true),
  progressStyle: z.enum(PROGRESS_STYLES).default("proportion"),
  showQubFormsBranding: z.boolean().default(true),
  /** Creator's own logo, shown top-center on the published form. */
  brandLogoUrl: z.string().url().nullable().default(null),
  navigationArrows: z.boolean().default(true),
  allowMultipleSubmissionsPerDevice: z.boolean().default(false),
  language: z.string().min(2).max(10).default("en"),
  redirectUrl: z.string().url().nullable().default(null),
  metaTitle: z.string().max(120).nullable().default(null),
  metaDescription: z.string().max(300).nullable().default(null),
  metaImageUrl: z.string().url().nullable().default(null),
  notifySelfEmails: z.array(z.string().email()).default([]),
  respondentNotification: respondentNotificationSchema.default({
    enabled: false,
    toFieldId: null,
    subject: "",
    body: "",
  }),
  digestCadence: z.enum(FORM_DIGEST_CADENCES).default("inherit"),
});
export type FormSettings = z.infer<typeof formSettingsSchema>;

/** Canonical defaults, applied when a form is created. */
export const DEFAULT_FORM_SETTINGS: FormSettings = formSettingsSchema.parse({});
