import type { WorkspaceInsightsDto } from "@qub/shared";
import { api } from "@/lib/api";

export const insightsApi = {
  workspace: (workspaceId: string) =>
    api.get<WorkspaceInsightsDto>(`/workspaces/${workspaceId}/insights`),
};
