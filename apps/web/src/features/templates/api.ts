import type { FormDetailDto, TemplateSummaryDto } from "@qub/shared";
import { api } from "@/lib/api";

export const templatesApi = {
  list: () =>
    api.get<{ templates: TemplateSummaryDto[] }>("/public/templates").then((r) => r.templates),
  use: (workspaceId: string, templateId: string) =>
    api.post<FormDetailDto>(`/workspaces/${workspaceId}/use-template/${templateId}`),
};
