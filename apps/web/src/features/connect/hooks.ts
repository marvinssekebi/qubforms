import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qk, type CreateWebhookInput, type UpdateWebhookInput } from "@qub/shared";
import { toast } from "sonner";
import { connectApi } from "./api";

export function useWebhooks(formId: string) {
  return useQuery({
    queryKey: qk.webhooks(formId),
    queryFn: () => connectApi.listWebhooks(formId),
  });
}

export function useDeliveries(formId: string, webhookId: string, enabled: boolean) {
  return useQuery({
    queryKey: qk.webhookDeliveries(formId, webhookId),
    queryFn: () => connectApi.listDeliveries(formId, webhookId),
    enabled,
  });
}

export function useCreateWebhook(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWebhookInput) => connectApi.createWebhook(formId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.webhooks(formId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateWebhook(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ webhookId, patch }: { webhookId: string; patch: UpdateWebhookInput }) =>
      connectApi.updateWebhook(formId, webhookId, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.webhooks(formId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteWebhook(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (webhookId: string) => connectApi.deleteWebhook(formId, webhookId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.webhooks(formId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useTestWebhook(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (webhookId: string) => connectApi.testWebhook(formId, webhookId),
    onSuccess: (_d, webhookId) => {
      toast.success("Test request sent.");
      qc.invalidateQueries({ queryKey: qk.webhookDeliveries(formId, webhookId) });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRetryDelivery(formId: string, webhookId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (deliveryId: string) => connectApi.retryDelivery(formId, deliveryId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.webhookDeliveries(formId, webhookId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}
