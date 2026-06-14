import type {
  CreateFieldInput,
  CreateFormInput,
  CreateHiddenFieldInput,
  CreateLogicRuleInput,
  CreateThemeInput,
  CreateVariableInput,
  EndingScreenDto,
  EndingScreenInput,
  FieldDto,
  FormDetailDto,
  FormSummaryDto,
  FormVariableDto,
  TrashedFormDto,
  HiddenFieldDto,
  LogicRuleDto,
  ThemeDto,
  UpdateFieldInput,
  UpdateFormInput,
  UpdateLogicRuleInput,
  UpdateThemeInput,
  UpdateVariableInput,
  WelcomeScreenDto,
  WelcomeScreenInput,
} from "@qub/shared";
import { api } from "@/lib/api";

export const formsApi = {
  list: (workspaceId: string) =>
    api.get<{ forms: FormSummaryDto[] }>(`/workspaces/${workspaceId}/forms`).then((r) => r.forms),
  themes: (workspaceId: string) =>
    api.get<{ themes: ThemeDto[] }>(`/workspaces/${workspaceId}/themes`).then((r) => r.themes),
  createTheme: (workspaceId: string, input: CreateThemeInput) =>
    api.post<ThemeDto>(`/workspaces/${workspaceId}/themes`, input),
  updateTheme: (workspaceId: string, themeId: string, patch: UpdateThemeInput) =>
    api.patch<ThemeDto>(`/workspaces/${workspaceId}/themes/${themeId}`, patch),
  deleteTheme: (workspaceId: string, themeId: string) =>
    api.delete<void>(`/workspaces/${workspaceId}/themes/${themeId}`),

  create: (workspaceId: string, input: CreateFormInput) =>
    api.post<FormDetailDto>(`/workspaces/${workspaceId}/forms`, input),
  get: (formId: string) => api.get<FormDetailDto>(`/forms/${formId}`),
  update: (formId: string, patch: UpdateFormInput) =>
    api.patch<FormDetailDto>(`/forms/${formId}`, patch),
  remove: (formId: string) => api.delete<void>(`/forms/${formId}`),
  trash: (workspaceId: string) =>
    api.get<{ forms: TrashedFormDto[] }>(`/workspaces/${workspaceId}/trash`).then((r) => r.forms),
  restore: (formId: string) => api.post<void>(`/forms/${formId}/restore`),
  purge: (formId: string) => api.delete<void>(`/forms/${formId}/permanent`),
  emptyTrash: (workspaceId: string) => api.delete<void>(`/workspaces/${workspaceId}/trash`),
  duplicate: (formId: string) => api.post<FormDetailDto>(`/forms/${formId}/duplicate`),
  publish: (formId: string) => api.post<FormDetailDto>(`/forms/${formId}/publish`),
  close: (formId: string) => api.post<FormDetailDto>(`/forms/${formId}/close`),

  createField: (formId: string, input: CreateFieldInput) =>
    api.post<FieldDto>(`/forms/${formId}/fields`, input),
  updateField: (formId: string, fieldId: string, patch: UpdateFieldInput) =>
    api.patch<FieldDto>(`/forms/${formId}/fields/${fieldId}`, patch),
  deleteField: (formId: string, fieldId: string) =>
    api.delete<void>(`/forms/${formId}/fields/${fieldId}`),
  duplicateField: (formId: string, fieldId: string) =>
    api.post<FieldDto>(`/forms/${formId}/fields/${fieldId}/duplicate`),
  reorderField: (formId: string, fieldId: string, afterFieldId: string | null) =>
    api.patch<FieldDto>(`/forms/${formId}/fields/${fieldId}/position`, { afterFieldId }),

  upsertWelcome: (formId: string, input: WelcomeScreenInput) =>
    api.put<WelcomeScreenDto>(`/forms/${formId}/welcome-screen`, input),
  deleteWelcome: (formId: string) => api.delete<void>(`/forms/${formId}/welcome-screen`),
  createEnding: (formId: string, input: EndingScreenInput) =>
    api.post<EndingScreenDto>(`/forms/${formId}/endings`, input),
  updateEnding: (formId: string, endingId: string, input: EndingScreenInput) =>
    api.patch<EndingScreenDto>(`/forms/${formId}/endings/${endingId}`, input),
  deleteEnding: (formId: string, endingId: string) =>
    api.delete<void>(`/forms/${formId}/endings/${endingId}`),

  createLogicRule: (formId: string, input: CreateLogicRuleInput) =>
    api.post<LogicRuleDto>(`/forms/${formId}/logic`, input),
  updateLogicRule: (formId: string, ruleId: string, patch: UpdateLogicRuleInput) =>
    api.patch<LogicRuleDto>(`/forms/${formId}/logic/${ruleId}`, patch),
  deleteLogicRule: (formId: string, ruleId: string) =>
    api.delete<void>(`/forms/${formId}/logic/${ruleId}`),

  createVariable: (formId: string, input: CreateVariableInput) =>
    api.post<FormVariableDto>(`/forms/${formId}/variables`, input),
  updateVariable: (formId: string, variableId: string, patch: UpdateVariableInput) =>
    api.patch<FormVariableDto>(`/forms/${formId}/variables/${variableId}`, patch),
  deleteVariable: (formId: string, variableId: string) =>
    api.delete<void>(`/forms/${formId}/variables/${variableId}`),

  createHiddenField: (formId: string, input: CreateHiddenFieldInput) =>
    api.post<HiddenFieldDto>(`/forms/${formId}/hidden-fields`, input),
  deleteHiddenField: (formId: string, hiddenFieldId: string) =>
    api.delete<void>(`/forms/${formId}/hidden-fields/${hiddenFieldId}`),
};
