import type { InsightsPeriod, WorkspaceInsightsDto } from "@qub/shared";
import { api } from "@/lib/api";

export const insightsApi = {
  workspace: (workspaceId: string, period: InsightsPeriod) =>
    api.get<WorkspaceInsightsDto>(`/workspaces/${workspaceId}/insights?period=${period}`),
};
