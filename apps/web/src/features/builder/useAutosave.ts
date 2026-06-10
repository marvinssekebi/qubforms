import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { qk, type FieldDto, type FormDetailDto, type UpdateFieldInput } from "@qub/shared";
import { toast } from "sonner";
import { formsApi } from "@/features/forms/api";

export type SaveState = "idle" | "saving" | "saved";

/**
 * Builder autosave for field edits: echoes the change into the query cache
 * immediately (responsive typing) and debounces the network PATCH (spec §5.3).
 * Tracks a coarse save state for the top bar's "Saving… / Saved" indicator.
 */
export function useFieldAutosave(formId: string) {
  const qc = useQueryClient();
  const [state, setState] = React.useState<SaveState>("idle");
  const timers = React.useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const pending = React.useRef(new Map<string, UpdateFieldInput>());

  const flush = React.useCallback(
    async (fieldId: string) => {
      const patch = pending.current.get(fieldId);
      pending.current.delete(fieldId);
      timers.current.delete(fieldId);
      if (!patch) return;
      setState("saving");
      try {
        const updated = await formsApi.updateField(formId, fieldId, patch);
        qc.setQueryData<FormDetailDto>(qk.form(formId), (prev) =>
          prev
            ? { ...prev, fields: prev.fields.map((f) => (f.id === updated.id ? updated : f)) }
            : prev,
        );
        setState("saved");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Failed to save.");
        qc.invalidateQueries({ queryKey: qk.form(formId) });
        setState("idle");
      }
    },
    [formId, qc],
  );

  const save = React.useCallback(
    (fieldId: string, patch: UpdateFieldInput) => {
      // 1) Immediate optimistic echo into the cache.
      qc.setQueryData<FormDetailDto>(qk.form(formId), (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          fields: prev.fields.map((f) =>
            f.id === fieldId ? applyPatch(f, patch) : f,
          ),
        };
      });
      // 2) Merge into pending and debounce the network write.
      pending.current.set(fieldId, { ...pending.current.get(fieldId), ...patch });
      const existing = timers.current.get(fieldId);
      if (existing) clearTimeout(existing);
      timers.current.set(fieldId, setTimeout(() => void flush(fieldId), 600));
    },
    [formId, qc, flush],
  );

  React.useEffect(() => {
    const t = timers.current;
    return () => t.forEach((timer) => clearTimeout(timer));
  }, []);

  return { save, state };
}

function applyPatch(field: FieldDto, patch: UpdateFieldInput): FieldDto {
  return {
    ...field,
    ...("title" in patch ? { title: patch.title ?? "" } : {}),
    ...("description" in patch ? { description: patch.description ?? null } : {}),
    ...("required" in patch ? { required: patch.required ?? false } : {}),
    ...("attachment" in patch ? { attachment: patch.attachment ?? null } : {}),
    ...("properties" in patch
      ? { properties: { ...field.properties, ...patch.properties } }
      : {}),
  };
}
