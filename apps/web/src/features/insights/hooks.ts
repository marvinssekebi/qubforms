import { useQuery } from "@tanstack/react-query";
import { qk } from "@qub/shared";
import { insightsApi } from "./api";

export function useWorkspaceInsights(workspaceId: string) {
  return useQuery({
    queryKey: qk.workspaceInsights(workspaceId),
    queryFn: () => insightsApi.workspace(workspaceId),
    enabled: !!workspaceId,
  });
}
