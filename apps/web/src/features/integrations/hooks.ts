import { useQuery } from "@tanstack/react-query";
import { qk } from "@qub/shared";
import { integrationsApi } from "./api";

export function useWorkspaceIntegrations(workspaceId: string) {
  return useQuery({
    queryKey: qk.workspaceIntegrations(workspaceId),
    queryFn: () => integrationsApi.workspace(workspaceId),
    enabled: !!workspaceId,
  });
}
