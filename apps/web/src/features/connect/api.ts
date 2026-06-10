import type {
  CreateWebhookInput,
  UpdateWebhookInput,
  WebhookDeliveryDto,
  WebhookDto,
} from "@qub/shared";
import { api } from "@/lib/api";

export const connectApi = {
  listWebhooks: (formId: string) =>
    api.get<{ webhooks: WebhookDto[] }>(`/forms/${formId}/webhooks`).then((r) => r.webhooks),
  createWebhook: (formId: string, input: CreateWebhookInput) =>
    api.post<WebhookDto>(`/forms/${formId}/webhooks`, input),
  updateWebhook: (formId: string, webhookId: string, patch: UpdateWebhookInput) =>
    api.patch<WebhookDto>(`/forms/${formId}/webhooks/${webhookId}`, patch),
  deleteWebhook: (formId: string, webhookId: string) =>
    api.delete<void>(`/forms/${formId}/webhooks/${webhookId}`),
  testWebhook: (formId: string, webhookId: string) =>
    api.post<WebhookDeliveryDto>(`/forms/${formId}/webhooks/${webhookId}/test`),
  listDeliveries: (formId: string, webhookId: string) =>
    api
      .get<{ deliveries: WebhookDeliveryDto[] }>(`/forms/${formId}/webhooks/${webhookId}/deliveries`)
      .then((r) => r.deliveries),
  retryDelivery: (formId: string, deliveryId: string) =>
    api.post<WebhookDeliveryDto>(`/forms/${formId}/deliveries/${deliveryId}/retry`),
};
