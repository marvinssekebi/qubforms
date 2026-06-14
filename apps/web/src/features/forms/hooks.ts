import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import {
  qk,
  type CreateHiddenFieldInput,
  type CreateLogicRuleInput,
  type CreateThemeInput,
  type CreateVariableInput,
  type EndingScreenInput,
  type FieldDto,
  type FormDetailDto,
  type UpdateFieldInput,
  type UpdateFormInput,
  type UpdateLogicRuleInput,
  type UpdateThemeInput,
  type UpdateVariableInput,
  type WelcomeScreenInput,
} from "@qub/shared";
import { toast } from "sonner";
import { formsApi } from "./api";

/* ------------------------------ Queries ------------------------------ */

export function useForms(workspaceId: string) {
  return useQuery({
    queryKey: qk.forms(workspaceId),
    queryFn: () => formsApi.list(workspaceId),
  });
}

export function useThemes(workspaceId: string) {
  return useQuery({
    queryKey: qk.themes(workspaceId),
    queryFn: () => formsApi.themes(workspaceId),
    staleTime: 60 * 60 * 1000,
  });
}

export function useForm(formId: string) {
  return useQuery({
    queryKey: qk.form(formId),
    queryFn: () => formsApi.get(formId),
  });
}

/* --------------------------- Theme mutations --------------------------- */

export function useCreateTheme(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateThemeInput) => formsApi.createTheme(workspaceId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.themes(workspaceId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateTheme(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ themeId, patch }: { themeId: string; patch: UpdateThemeInput }) =>
      formsApi.updateTheme(workspaceId, themeId, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.themes(workspaceId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteTheme(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (themeId: string) => formsApi.deleteTheme(workspaceId, themeId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.themes(workspaceId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

/* ------------------------- Cache helpers ------------------------- */

function patchFormCache(
  qc: QueryClient,
  formId: string,
  fn: (form: FormDetailDto) => FormDetailDto,
) {
  qc.setQueryData<FormDetailDto>(qk.form(formId), (prev) => (prev ? fn(prev) : prev));
}

/* --------------------------- Form mutations --------------------------- */

export function useCreateForm(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (title: string) => formsApi.create(workspaceId, { title }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.forms(workspaceId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteForm(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formId: string) => formsApi.remove(formId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.forms(workspaceId) });
      qc.invalidateQueries({ queryKey: qk.trash(workspaceId) });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useTrashedForms(workspaceId: string) {
  return useQuery({
    queryKey: qk.trash(workspaceId),
    queryFn: () => formsApi.trash(workspaceId),
  });
}

export function useRestoreForm(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formId: string) => formsApi.restore(formId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.trash(workspaceId) });
      qc.invalidateQueries({ queryKey: qk.forms(workspaceId) });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function usePurgeForm(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formId: string) => formsApi.purge(formId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.trash(workspaceId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useEmptyTrash(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => formsApi.emptyTrash(workspaceId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.trash(workspaceId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDuplicateForm(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formId: string) => formsApi.duplicate(formId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.forms(workspaceId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateForm(formId: string, workspaceId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: UpdateFormInput) => formsApi.update(formId, patch),
    onSuccess: (form) => {
      qc.setQueryData(qk.form(formId), form);
      if (workspaceId) qc.invalidateQueries({ queryKey: qk.forms(workspaceId) });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function usePublishForm(formId: string, workspaceId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => formsApi.publish(formId),
    onSuccess: (form) => {
      qc.setQueryData(qk.form(formId), form);
      if (workspaceId) qc.invalidateQueries({ queryKey: qk.forms(workspaceId) });
      toast.success("Form published.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useCloseForm(formId: string, workspaceId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => formsApi.close(formId),
    onSuccess: (form) => {
      qc.setQueryData(qk.form(formId), form);
      if (workspaceId) qc.invalidateQueries({ queryKey: qk.forms(workspaceId) });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/* --------------------------- Field mutations --------------------------- */

export function useCreateField(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { type: FieldDto["type"]; afterFieldId?: string | null }) =>
      formsApi.createField(formId, input),
    onSuccess: (field) => {
      patchFormCache(qc, formId, (f) => ({ ...f, fields: sortFields([...f.fields, field]) }));
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateField(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ fieldId, patch }: { fieldId: string; patch: UpdateFieldInput }) =>
      formsApi.updateField(formId, fieldId, patch),
    // Optimistic: reflect the edit immediately (autosave UX).
    onMutate: async ({ fieldId, patch }) => {
      await qc.cancelQueries({ queryKey: qk.form(formId) });
      const prev = qc.getQueryData<FormDetailDto>(qk.form(formId));
      patchFormCache(qc, formId, (f) => ({
        ...f,
        fields: f.fields.map((fld) =>
          fld.id === fieldId
            ? {
                ...fld,
                ...("title" in patch ? { title: patch.title ?? fld.title } : {}),
                ...("description" in patch ? { description: patch.description ?? null } : {}),
                ...("required" in patch ? { required: patch.required ?? fld.required } : {}),
                ...("properties" in patch
                  ? { properties: { ...fld.properties, ...patch.properties } }
                  : {}),
                ...("attachment" in patch ? { attachment: patch.attachment ?? null } : {}),
              }
            : fld,
        ),
      }));
      return { prev };
    },
    onError: (e: Error, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.form(formId), ctx.prev);
      toast.error(e.message);
    },
    onSuccess: (field) => {
      patchFormCache(qc, formId, (f) => ({
        ...f,
        fields: f.fields.map((fld) => (fld.id === field.id ? field : fld)),
      }));
    },
  });
}

export function useDeleteField(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (fieldId: string) => formsApi.deleteField(formId, fieldId),
    onSuccess: (_v, fieldId) => {
      patchFormCache(qc, formId, (f) => ({
        ...f,
        fields: f.fields.filter((fld) => fld.id !== fieldId),
      }));
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDuplicateField(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (fieldId: string) => formsApi.duplicateField(formId, fieldId),
    onSuccess: (field) =>
      patchFormCache(qc, formId, (f) => ({ ...f, fields: sortFields([...f.fields, field]) })),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useReorderField(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ fieldId, afterFieldId }: { fieldId: string; afterFieldId: string | null }) =>
      formsApi.reorderField(formId, fieldId, afterFieldId),
    onSuccess: (field) =>
      patchFormCache(qc, formId, (f) => ({
        ...f,
        fields: sortFields(f.fields.map((fld) => (fld.id === field.id ? field : fld))),
      })),
    onError: (e: Error) => toast.error(e.message),
  });
}

function sortFields(fields: FieldDto[]): FieldDto[] {
  return [...fields].sort((a, b) => (a.position < b.position ? -1 : a.position > b.position ? 1 : 0));
}

/* --------------------------- Screen mutations --------------------------- */

export function useUpsertWelcome(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: WelcomeScreenInput) => formsApi.upsertWelcome(formId, input),
    onSuccess: (welcome) =>
      patchFormCache(qc, formId, (f) => ({ ...f, welcomeScreen: welcome })),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteWelcome(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => formsApi.deleteWelcome(formId),
    onSuccess: () => patchFormCache(qc, formId, (f) => ({ ...f, welcomeScreen: null })),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useCreateEnding(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: EndingScreenInput) => formsApi.createEnding(formId, input),
    onSuccess: (ending) =>
      patchFormCache(qc, formId, (f) => ({ ...f, endings: [...f.endings, ending] })),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateEnding(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ endingId, input }: { endingId: string; input: EndingScreenInput }) =>
      formsApi.updateEnding(formId, endingId, input),
    onSuccess: (ending) =>
      patchFormCache(qc, formId, (f) => ({
        ...f,
        endings: f.endings.map((e) => (e.id === ending.id ? ending : e)),
      })),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteEnding(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (endingId: string) => formsApi.deleteEnding(formId, endingId),
    onSuccess: (_v, endingId) =>
      patchFormCache(qc, formId, (f) => ({
        ...f,
        endings: f.endings.filter((e) => e.id !== endingId),
      })),
    onError: (e: Error) => toast.error(e.message),
  });
}

/* --------------------------- Logic mutations --------------------------- */

export function useCreateLogicRule(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateLogicRuleInput) => formsApi.createLogicRule(formId, input),
    onSuccess: (rule) =>
      patchFormCache(qc, formId, (f) => ({ ...f, logic: [...f.logic, rule] })),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateLogicRule(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ruleId, patch }: { ruleId: string; patch: UpdateLogicRuleInput }) =>
      formsApi.updateLogicRule(formId, ruleId, patch),
    onSuccess: (rule) =>
      patchFormCache(qc, formId, (f) => ({
        ...f,
        logic: f.logic.map((r) => (r.id === rule.id ? rule : r)),
      })),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteLogicRule(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ruleId: string) => formsApi.deleteLogicRule(formId, ruleId),
    onSuccess: (_v, ruleId) =>
      patchFormCache(qc, formId, (f) => ({
        ...f,
        logic: f.logic.filter((r) => r.id !== ruleId),
      })),
    onError: (e: Error) => toast.error(e.message),
  });
}

/* -------------------------- Variable mutations -------------------------- */

export function useCreateVariable(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateVariableInput) => formsApi.createVariable(formId, input),
    onSuccess: (variable) =>
      patchFormCache(qc, formId, (f) => ({ ...f, variables: [...f.variables, variable] })),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateVariable(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ variableId, patch }: { variableId: string; patch: UpdateVariableInput }) =>
      formsApi.updateVariable(formId, variableId, patch),
    onSuccess: (variable) =>
      patchFormCache(qc, formId, (f) => ({
        ...f,
        variables: f.variables.map((v) => (v.id === variable.id ? variable : v)),
      })),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteVariable(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (variableId: string) => formsApi.deleteVariable(formId, variableId),
    onSuccess: (_v, variableId) =>
      patchFormCache(qc, formId, (f) => ({
        ...f,
        variables: f.variables.filter((v) => v.id !== variableId),
      })),
    onError: (e: Error) => toast.error(e.message),
  });
}

/* ----------------------- Hidden-field mutations ----------------------- */

export function useCreateHiddenField(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateHiddenFieldInput) => formsApi.createHiddenField(formId, input),
    onSuccess: (hidden) =>
      patchFormCache(qc, formId, (f) => ({ ...f, hiddenFields: [...f.hiddenFields, hidden] })),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteHiddenField(formId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (hiddenFieldId: string) => formsApi.deleteHiddenField(formId, hiddenFieldId),
    onSuccess: (_v, hiddenFieldId) =>
      patchFormCache(qc, formId, (f) => ({
        ...f,
        hiddenFields: f.hiddenFields.filter((h) => h.id !== hiddenFieldId),
      })),
    onError: (e: Error) => toast.error(e.message),
  });
}
