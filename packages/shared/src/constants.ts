/**
 * Canonical enums and constants shared across the API and web app.
 *
 * Each enum is declared once as a readonly tuple so it can power both a
 * Zod `z.enum(...)` (runtime validation) and a TypeScript union type
 * (compile-time safety) without drift.
 */

export const MEMBER_ROLES = ["owner", "admin", "member"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

/** Role hierarchy for authorization checks: higher number = more privilege. */
export const ROLE_RANK: Record<MemberRole, number> = {
  member: 1,
  admin: 2,
  owner: 3,
};

export const FORM_STATUSES = ["draft", "published", "closed"] as const;
export type FormStatus = (typeof FORM_STATUSES)[number];

export const RESPONSE_STATUSES = ["partial", "completed"] as const;
export type ResponseStatus = (typeof RESPONSE_STATUSES)[number];

export const VIEW_EVENT_KINDS = ["view", "start", "submit"] as const;
export type ViewEventKind = (typeof VIEW_EVENT_KINDS)[number];

export const WEBHOOK_DELIVERY_STATUSES = [
  "pending",
  "success",
  "failed",
] as const;
export type WebhookDeliveryStatus = (typeof WEBHOOK_DELIVERY_STATUSES)[number];

export const UPLOAD_KINDS = [
  "field_attachment",
  "theme_background",
  "answer_file",
  "avatar",
  "form_logo",
] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];

/** Every question/field type the platform supports (spec §5.1). */
export const FIELD_TYPES = [
  "multiple_choice",
  "picture_choice",
  "yes_no",
  "dropdown",
  "short_text",
  "long_text",
  "email",
  "phone",
  "number",
  "currency",
  "date",
  "time",
  "rating",
  "opinion_scale",
  "slider",
  "nps",
  "ranking",
  "matrix",
  "file_upload",
  "website",
  "address",
  "legal",
  "signature",
  "statement",
  "question_group",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const VARIABLE_TYPES = ["number", "string"] as const;
export type VariableType = (typeof VARIABLE_TYPES)[number];

export const LOGIC_OPERATORS = [
  "is",
  "is_not",
  "contains",
  "begins_with",
  "gt",
  "lt",
  "gte",
  "lte",
  "is_answered",
  "is_not_answered",
] as const;
export type LogicOperator = (typeof LOGIC_OPERATORS)[number];

export const PROGRESS_STYLES = ["percentage", "proportion"] as const;
export type ProgressStyle = (typeof PROGRESS_STYLES)[number];

export const ATTACHMENT_LAYOUTS = [
  "stack",
  "float-left",
  "float-right",
  "split",
  "wallpaper",
] as const;
export type AttachmentLayout = (typeof ATTACHMENT_LAYOUTS)[number];

export const THEME_ALIGNMENTS = ["left", "center"] as const;
export type ThemeAlignment = (typeof THEME_ALIGNMENTS)[number];

export const FIELD_SIZES = ["sm", "md", "lg"] as const;
export type FieldSize = (typeof FIELD_SIZES)[number];

export const THEME_BACKGROUND_STYLES = ["solid", "gradient", "mesh", "grid", "spotlight"] as const;
export type ThemeBackgroundStyle = (typeof THEME_BACKGROUND_STYLES)[number];

export const THEME_SURFACE_STYLES = ["open", "card", "glass"] as const;
export type ThemeSurfaceStyle = (typeof THEME_SURFACE_STYLES)[number];

export const THEME_CHOICE_STYLES = ["outline", "soft", "solid", "minimal"] as const;
export type ThemeChoiceStyle = (typeof THEME_CHOICE_STYLES)[number];

export const THEME_BUTTON_STYLES = ["solid", "outline", "soft"] as const;
export type ThemeButtonStyle = (typeof THEME_BUTTON_STYLES)[number];

export const THEME_BORDER_STYLES = ["none", "thin", "bold"] as const;
export type ThemeBorderStyle = (typeof THEME_BORDER_STYLES)[number];

export const THEME_SHADOW_STYLES = ["none", "soft", "dramatic"] as const;
export type ThemeShadowStyle = (typeof THEME_SHADOW_STYLES)[number];

export const THEME_SPACING_STYLES = ["compact", "balanced", "airy"] as const;
export type ThemeSpacingStyle = (typeof THEME_SPACING_STYLES)[number];

export const THEME_MOTION_STYLES = ["none", "subtle", "playful"] as const;
export type ThemeMotionStyle = (typeof THEME_MOTION_STYLES)[number];

export const THEME_ARTWORK_STYLES = [
  "none",
  "line-orb",
  "landscape",
  "organic",
  "botanical",
  "constellation",
] as const;
export type ThemeArtworkStyle = (typeof THEME_ARTWORK_STYLES)[number];

export const THEME_ARTWORK_PLACEMENTS = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
  "full",
] as const;
export type ThemeArtworkPlacement = (typeof THEME_ARTWORK_PLACEMENTS)[number];

export const THEME_ARTWORK_INTENSITIES = ["subtle", "balanced", "bold"] as const;
export type ThemeArtworkIntensity = (typeof THEME_ARTWORK_INTENSITIES)[number];

/** Fonts the renderer can load; powers the theme editor <select> and validation. */
export const FONT_FAMILIES = [
  "Inter",
  "Poppins",
  "DM Sans",
  "Fraunces",
  "Playfair Display",
  "IBM Plex Mono",
  "Bricolage Grotesque",
] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];

export const RATING_ICONS = ["star", "heart", "thumb"] as const;
export type RatingIcon = (typeof RATING_ICONS)[number];

/** Auth/token lifetimes — used by both the API and the client for UX timing. */
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
export const REFRESH_TOKEN_TTL_SECONDS = 90 * 24 * 60 * 60; // 90 days
export const REFRESH_COOKIE_NAME = "qub_rt";

/** Branding: the wordmark shown on the "Powered by" badge of public forms. */
export const BRAND_NAME = "Qub-Forms";
export const BRAND_TAGLINE = "Forms worth filling out.";

/** Email-digest cadence at the workspace level (spec §digest). */
export const DIGEST_CADENCES = ["off", "daily", "weekly", "monthly"] as const;
export type DigestCadence = (typeof DIGEST_CADENCES)[number];

/** Form-level cadence adds `inherit` (use the workspace roll-up). */
export const FORM_DIGEST_CADENCES = ["inherit", ...DIGEST_CADENCES] as const;
export type FormDigestCadence = (typeof FORM_DIGEST_CADENCES)[number];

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
