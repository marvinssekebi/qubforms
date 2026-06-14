import { useQuery } from "@tanstack/react-query";
import { qk, type InsightsPeriod } from "@qub/shared";
import { insightsApi } from "./api";

export function useWorkspaceInsights(workspaceId: string, period: InsightsPeriod) {
  return useQuery({
    queryKey: [...qk.workspaceInsights(workspaceId), period],
    queryFn: () => insightsApi.workspace(workspaceId, period),
    enabled: !!workspaceId,
  });
}
