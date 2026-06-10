import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { VARIABLE_TYPES, type FormVariableDto, type VariableType } from "@qub/shared";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useCreateVariable,
  useDeleteVariable,
  useUpdateVariable,
} from "@/features/forms/hooks";

/**
 * Manage a form's variables (spec §3 form_variables, §5.3). Variables hold
 * running state — a quiz `score`, a `price`, etc. — that logic rules mutate and
 * recall can pipe into question text. Names must be safe identifiers.
 */
export function VariablesDialog({
  open,
  onClose,
  formId,
  variables,
}: {
  open: boolean;
  onClose: () => void;
  formId: string;
  variables: FormVariableDto[];
}) {
  const create = useCreateVariable(formId);
  const update = useUpdateVariable(formId);
  const remove = useDeleteVariable(formId);

  const [name, setName] = React.useState("");
  const [type, setType] = React.useState<VariableType>("number");
  const [defaultValue, setDefaultValue] = React.useState("");

  function add() {
    const trimmed = name.trim();
    if (!trimmed) return;
    create.mutate(
      { name: trimmed, type, defaultValue: defaultValue.trim() || null },
      {
        onSuccess: () => {
          setName("");
          setDefaultValue("");
        },
      },
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="Variables">
      <div className="space-y-4">
        <p className="text-xs text-muted">
          Track running values across the form — like a quiz <code>score</code> —
          and use them in logic conditions, actions, and recall.
        </p>

        {variables.length > 0 ? (
          <div className="space-y-2">
            {variables.map((v) => (
              <div key={v.id} className="flex items-center gap-2 rounded-lg border border-line p-2">
                <span className="flex-1 truncate font-mono text-sm text-ink">{v.name}</span>
                <span className="text-xs text-muted">{v.type}</span>
                <Input
                  defaultValue={v.defaultValue ?? ""}
                  placeholder="default"
                  onBlur={(e) =>
                    update.mutate({
                      variableId: v.id,
                      patch: { defaultValue: e.target.value.trim() || null },
                    })
                  }
                  className="h-8 w-24 text-xs"
                />
                <button
                  type="button"
                  onClick={() => remove.mutate(v.id)}
                  aria-label={`Delete ${v.name}`}
                  className="rounded p-1 text-muted hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-xs text-muted">
            No variables yet.
          </p>
        )}

        <div className="flex items-end gap-2 border-t border-line pt-4">
          <label className="flex-1 space-y-1">
            <span className="text-xs font-medium text-ink">Name</span>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && add()}
              placeholder="score"
              className="h-9"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-ink">Type</span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as VariableType)}
              className="h-9 rounded-lg border border-line bg-surface px-2 text-sm"
            >
              {VARIABLE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-ink">Default</span>
            <Input
              value={defaultValue}
              onChange={(e) => setDefaultValue(e.target.value)}
              placeholder={type === "number" ? "0" : ""}
              className="h-9 w-20"
            />
          </label>
          <Button size="sm" onClick={add} disabled={create.isPending || !name.trim()}>
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>
      </div>
    </Modal>
  );
}
