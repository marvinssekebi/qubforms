import type {
  AttachmentLayout,
  LogicOperator,
  ThemeAlignment,
  FieldSize,
  ThemeBackgroundStyle,
  ThemeBorderStyle,
  ThemeButtonStyle,
  ThemeChoiceStyle,
  ThemeMotionStyle,
  ThemeShadowStyle,
  ThemeSpacingStyle,
  ThemeSurfaceStyle,
  ThemeArtworkIntensity,
  ThemeArtworkPlacement,
  ThemeArtworkStyle,
} from "./constants";

/**
 * Structural contracts for jsonb columns. These intentionally use index
 * signatures / unions rather than `any` so the DB layer stays typed; Phase 2
 * replaces the loose `properties` bag with per-type discriminated Zod schemas.
 */

/** Field `attachment` jsonb (spec §3 fields). */
export interface FieldAttachment {
  kind: "image" | "video";
  url: string;
  layout: AttachmentLayout;
  brightness?: number;
}

/** Type-specific field config. Narrowed per field type in Phase 2. */
export interface FieldProperties {
  choices?: Array<{ id: string; label: string; imageUrl?: string | null }>;
  allowMultiple?: boolean;
  allowOther?: boolean;
  randomize?: boolean;
  alphabetize?: boolean;
  layout?: "list" | "grid";
  showLabels?: boolean;
  superSize?: boolean;
  maxChars?: number | null;
  steps?: number;
  startAtOne?: boolean;
  labels?: { left?: string; center?: string; right?: string };
  ratingIcon?: "star" | "heart" | "thumb";
  icon?: "star" | "heart" | "thumb";
  dateFormat?: "DDMMYYYY" | "MMDDYYYY" | "YYYYMMDD";
  format?: "DDMMYYYY" | "MMDDYYYY" | "YYYYMMDD";
  separator?: "/" | "-" | ".";
  min?: number | null;
  max?: number | null;
  step?: number;
  decimals?: 0 | 2;
  use24Hour?: boolean;
  currency?: string;
  defaultCountry?: string;
  acceptedFileTypes?: string[];
  maxFileSizeMb?: number;
  rows?: Array<{ id: string; label: string }>;
  columns?: Array<{ id: string; label: string }>;
  allowMultiplePerRow?: boolean;
  acceptLabel?: string;
  declineLabel?: string;
  buttonText?: string;
  showQuotationMark?: boolean;
  [key: string]: unknown;
}

/** A single clause in a logic condition tree (spec §3 logic_rules). */
export interface LogicClause {
  fieldRef?: string;
  variable?: string;
  operator: LogicOperator;
  value?: string | number | boolean | null;
}
export interface LogicConditionGroup {
  op: "and" | "or";
  clauses: LogicClause[];
}
export type LogicAction =
  | { type: "jump"; toRef: string }
  | { type: "add" | "subtract" | "multiply" | "set"; variable: string; value: number | string };

/** Theme color palette (spec §3 themes). */
export interface ThemeColors {
  question: string;
  answer: string;
  button: string;
  buttonText: string;
  background: string;
}
export interface ThemeAppearance {
  backgroundStyle: ThemeBackgroundStyle;
  surfaceStyle: ThemeSurfaceStyle;
  choiceStyle: ThemeChoiceStyle;
  buttonStyle: ThemeButtonStyle;
  borderStyle: ThemeBorderStyle;
  shadowStyle: ThemeShadowStyle;
  spacing: ThemeSpacingStyle;
  motion: ThemeMotionStyle;
  artworkStyle: ThemeArtworkStyle;
  artworkPlacement: ThemeArtworkPlacement;
  artworkIntensity: ThemeArtworkIntensity;
}
export interface ThemeConfig {
  fontFamily: string;
  colors: ThemeColors;
  backgroundImageUrl: string | null;
  backgroundBrightness: number;
  alignment: ThemeAlignment;
  fieldSize: FieldSize;
  cornerRadius: number;
  appearance: ThemeAppearance;
}

export interface AddressValue {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

/** Normalized answer value union (spec §3 answers). Refined in Phase 2. */
export type AnswerValue =
  | { text: string }
  | { number: number }
  | { boolean: boolean }
  | { choices: { labels: string[]; other?: string } }
  | { date: string }
  | { email: string }
  | { url: string }
  | { phone: string }
  | { fileUrl: string; fileName: string; sizeBytes: number }
  | { ranking: string[] }
  | { matrix: Record<string, string> }
  | { time: string }
  | { address: AddressValue };

export interface ResponseMetadata {
  userAgent?: string;
  deviceType?: "desktop" | "mobile" | "tablet";
  referer?: string;
  ipHash?: string;
}
