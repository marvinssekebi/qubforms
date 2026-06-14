import type { WorkspaceIntegrationsDto } from "@qub/shared";
import { api } from "@/lib/api";

export const integrationsApi = {
  workspace: (workspaceId: string) =>
    api.get<WorkspaceIntegrationsDto>(`/workspaces/${workspaceId}/integrations`),
};
