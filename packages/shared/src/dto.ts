import type {
  DigestCadence,
  FieldType,
  FormStatus,
  ThemeAlignment,
  FieldSize,
  VariableType,
  WebhookDeliveryStatus,
} from "./constants";
import type {
  FieldAttachment,
  FieldProperties,
  LogicAction,
  LogicConditionGroup,
  ThemeAppearance,
  ThemeColors,
} from "./domain";
import type { FormSettings } from "./schemas/form-settings";

/** A logic rule as returned by the API (spec §3 logic_rules). */
export interface LogicRuleDto {
  id: string;
  formId: string;
  /** null = "after all fields" fallback rule. */
  fieldRef: string | null;
  position: number;
  conditions: LogicConditionGroup;
  actions: LogicAction[];
}

/** A form variable definition (spec §3 form_variables). */
export interface FormVariableDto {
  id: string;
  formId: string;
  name: string;
  type: VariableType;
  defaultValue: string | null;
}

/** A captured query-string field (spec §3 hidden_fields). */
export interface HiddenFieldDto {
  id: string;
  formId: string;
  name: string;
}

/* ------------------------- Workspaces & members ------------------------- */

export interface WorkspaceMemberDto {
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: import("./constants").MemberRole;
  joinedAt: string | null;
  isOwner: boolean;
}

export interface WorkspaceInviteDto {
  id: string;
  email: string;
  role: import("./constants").MemberRole;
  expiresAt: string;
  createdAt: string;
}

/** Full workspace settings view (spec §4.9). `role` is the caller's role. */
export interface WorkspaceDetailDto {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  role: import("./constants").MemberRole;
  digestCadence: DigestCadence;
  members: WorkspaceMemberDto[];
  invites: WorkspaceInviteDto[];
}

/** A soft-deleted form shown in the workspace Trash (Spec A). */
export interface TrashedFormDto {
  id: string;
  title: string;
  deletedAt: string; // ISO
  expiresAt: string; // ISO — deletedAt + 30 days
}

export type InsightsPeriod = "7d" | "30d" | "90d" | "all";

export interface MetricWithDelta {
  value: number;
  deltaPct: number | null; // null when period === "all" or no prior baseline
}

/** Cross-form analytics for the workspace Insights page. */
export interface WorkspaceInsightsDto {
  period: InsightsPeriod;
  totals: {
    views: MetricWithDelta;
    starts: MetricWithDelta;
    submissions: MetricWithDelta;
    startRate: MetricWithDelta;
    completionRate: MetricWithDelta;
    abandonmentRate: MetricWithDelta;
    avgDurationSeconds: number;
  };
  funnel: { views: number; starts: number; submissions: number };
  devices: { device: string; count: number }[];
  timeSeries: { date: string; views: number; starts: number; submissions: number }[];
  topSources: { source: string; count: number }[];
  topForms: {
    id: string;
    title: string;
    views: number;
    starts: number;
    submissions: number;
    completionRate: number;
  }[];
}

/** One webhook in the workspace Integrations rollup (Spec B). */
export interface WorkspaceWebhookDto {
  id: string;
  formId: string;
  formTitle: string;
  url: string;
  enabled: boolean;
  failedCount: number;
}

/** Read-only workspace Integrations overview (Spec B). */
export interface WorkspaceIntegrationsDto {
  webhooks: WorkspaceWebhookDto[];
  apiKeys: ApiKeyDto[];
}

/** Invite preview shown on the accept page (no auth required). */
export interface InvitePreviewDto {
  workspaceName: string;
  email: string;
  role: import("./constants").MemberRole;
  expired: boolean;
}

/* ------------------------------- API keys ------------------------------- */

export interface ApiKeyDto {
  id: string;
  name: string;
  /** Short non-secret fingerprint for identification (the key is never stored). */
  hint: string;
  lastUsedAt: string | null;
  createdAt: string;
}

/** Returned once on creation — includes the full key, shown to the user once. */
export interface CreatedApiKeyDto extends ApiKeyDto {
  key: string;
}

/* ------------------------------ Templates ------------------------------- */

export interface TemplateSummaryDto {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string | null;
  fieldCount: number;
}

/** A webhook endpoint (spec §3 webhooks). `secret` signs delivery payloads. */
export interface WebhookDto {
  id: string;
  formId: string;
  url: string;
  secret: string;
  enabled: boolean;
  createdAt: string;
}

/** A single webhook delivery attempt record (spec §3 webhook_deliveries). */
export interface WebhookDeliveryDto {
  id: string;
  webhookId: string;
  responseId: string | null;
  status: WebhookDeliveryStatus;
  attempts: number;
  lastAttemptAt: string | null;
  nextAttemptAt: string | null;
  responseCode: number | null;
  createdAt: string;
}

/** Theme as returned by the API. */
export interface ThemeDto {
  id: string;
  workspaceId: string | null;
  name: string;
  fontFamily: string;
  colors: ThemeColors;
  backgroundImageUrl: string | null;
  backgroundBrightness: number;
  alignment: ThemeAlignment;
  fieldSize: FieldSize;
  cornerRadius: number;
  appearance: ThemeAppearance;
}

export interface FieldDto {
  id: string;
  formId: string;
  type: FieldType;
  title: string;
  description: string | null;
  ref: string;
  required: boolean;
  position: string;
  properties: FieldProperties;
  attachment: FieldAttachment | null;
}

export interface WelcomeScreenDto {
  id: string;
  formId: string;
  title: string;
  description: string | null;
  buttonText: string;
  attachment: FieldAttachment | null;
}

export interface EndingScreenDto {
  id: string;
  formId: string;
  ref: string;
  title: string;
  description: string | null;
  buttonText: string;
  attachment: FieldAttachment | null;
  properties: {
    showButton?: boolean;
    buttonLink?: string | null;
    shareIcons?: boolean;
    autoRedirectSeconds?: number | null;
  };
}

/** Compact form record for dashboard lists. */
export interface FormSummaryDto {
  id: string;
  title: string;
  slug: string;
  status: FormStatus;
  updatedAt: string;
  publishedAt: string | null;
  responseCount: number;
  completionRate: number;
  hasUnpublishedChanges: boolean;
}

/** Public, published form structure served to respondents (spec §5.2). */
export interface PublicFormDto {
  id: string;
  slug: string;
  title: string;
  settings: FormSettings;
  theme: ThemeDto;
  fields: FieldDto[];
  welcomeScreen: WelcomeScreenDto | null;
  endings: EndingScreenDto[];
  logic: LogicRuleDto[];
  variables: FormVariableDto[];
  hiddenFields: string[];
}

/** Wrapper so the renderer can show branded closed / limit states. */
export type PublicFormResult =
  | { state: "ok"; form: PublicFormDto }
  | { state: "closed" }
  | { state: "limit_reached" };

export interface StartResponseResult {
  responseId: string;
}

export interface SubmitResponseResult {
  /** ref of the ending screen to display (linear = first ending in Phase 3). */
  endingRef: string;
  redirectUrl: string | null;
}

/** Full form with structure for the builder. */
export interface FormDetailDto {
  id: string;
  workspaceId: string;
  title: string;
  slug: string;
  status: FormStatus;
  publishedAt: string | null;
  closedAt: string | null;
  closeAt: string | null;
  responseLimit: number | null;
  settings: FormSettings;
  themeId: string | null;
  theme: ThemeDto;
  hasUnpublishedChanges: boolean;
  fields: FieldDto[];
  welcomeScreen: WelcomeScreenDto | null;
  endings: EndingScreenDto[];
  logic: LogicRuleDto[];
  variables: FormVariableDto[];
  hiddenFields: HiddenFieldDto[];
  createdAt: string;
  updatedAt: string;
}
