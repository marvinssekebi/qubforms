import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { WorkspaceIntegrationsDto, WorkspaceWebhookDto } from "@qub/shared";
import { db } from "../../db/client";
import { forms, webhooks, webhookDeliveries } from "../../db/schema/index";
import { listApiKeys } from "../apikey.service";

/** Workspace-wide, read-only view of webhooks (with failure counts) + API keys. */
export async function getWorkspaceIntegrations(
  workspaceId: string,
): Promise<WorkspaceIntegrationsDto> {
  const hookRows = await db
    .select({
      id: webhooks.id,
      formId: webhooks.formId,
      formTitle: forms.title,
      url: webhooks.url,
      enabled: webhooks.enabled,
    })
    .from(webhooks)
    .innerJoin(forms, eq(forms.id, webhooks.formId))
    .where(and(eq(forms.workspaceId, workspaceId), isNull(forms.deletedAt)));

  const ids = hookRows.map((h) => h.id);
  const failed = new Map<string, number>();
  if (ids.length > 0) {
    const rows = await db
      .select({ webhookId: webhookDeliveries.webhookId, n: sql<number>`cast(count(*) as int)` })
      .from(webhookDeliveries)
      .where(and(inArray(webhookDeliveries.webhookId, ids), eq(webhookDeliveries.status, "failed")))
      .groupBy(webhookDeliveries.webhookId);
    for (const r of rows) failed.set(r.webhookId, r.n);
  }

  const webhookDtos: WorkspaceWebhookDto[] = hookRows.map((h) => ({
    id: h.id,
    formId: h.formId,
    formTitle: h.formTitle,
    url: h.url,
    enabled: h.enabled,
    failedCount: failed.get(h.id) ?? 0,
  }));

  const apiKeys = await listApiKeys(workspaceId);
  return { webhooks: webhookDtos, apiKeys };
}
