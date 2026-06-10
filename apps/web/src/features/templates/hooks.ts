import { useMutation, useQuery } from "@tanstack/react-query";
import { qk } from "@qub/shared";
import { toast } from "sonner";
import { templatesApi } from "./api";

export function useTemplates() {
  return useQuery({
    queryKey: qk.templates(),
    queryFn: templatesApi.list,
    staleTime: 60 * 60 * 1000,
  });
}

export function useUseTemplate(workspaceId: string) {
  return useMutation({
    mutationFn: (templateId: string) => templatesApi.use(workspaceId, templateId),
    onError: (e: Error) => toast.error(e.message),
  });
}
