/**
 * Centralized TanStack Query key factory (spec §7).
 *
 * Keeping keys here keeps invalidation precise and prevents typo-drift between
 * the component that reads and the mutation that invalidates.
 */
export const qk = {
  me: () => ["me"] as const,
  workspaces: () => ["workspaces"] as const,
  workspace: (wsId: string) => ["workspaces", wsId] as const,
  workspaceDetail: (wsId: string) => ["workspaces", wsId, "detail"] as const,
  workspaceMembers: (wsId: string) => ["workspaces", wsId, "members"] as const,
  apiKeys: (wsId: string) => ["workspaces", wsId, "api-keys"] as const,
  templates: () => ["templates"] as const,
  template: (slug: string) => ["templates", slug] as const,

  forms: (wsId: string) => ["workspaces", wsId, "forms"] as const,
  trash: (wsId: string) => ["workspaces", wsId, "trash"] as const,
  workspaceInsights: (wsId: string) => ["workspaces", wsId, "insights"] as const,
  workspaceIntegrations: (wsId: string) => ["workspaces", wsId, "integrations"] as const,
  form: (formId: string) => ["forms", formId] as const,
  fields: (formId: string) => ["forms", formId, "fields"] as const,
  logic: (formId: string) => ["forms", formId, "logic"] as const,
  variables: (formId: string) => ["forms", formId, "variables"] as const,
  themes: (wsId: string) => ["workspaces", wsId, "themes"] as const,

  responses: (formId: string, filters?: Record<string, unknown>) =>
    filters
      ? (["responses", formId, filters] as const)
      : (["responses", formId] as const),
  insights: (formId: string) => ["forms", formId, "insights"] as const,
  summary: (formId: string) => ["forms", formId, "summary"] as const,

  webhooks: (formId: string) => ["forms", formId, "webhooks"] as const,
  webhookDeliveries: (formId: string, webhookId: string) =>
    ["forms", formId, "webhooks", webhookId, "deliveries"] as const,

  publicForm: (slug: string) => ["public", "forms", slug] as const,
} as const;
