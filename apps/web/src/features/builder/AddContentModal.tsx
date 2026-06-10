import * as React from "react";
import {
  FIELD_GROUPS,
  FIELD_GROUP_LABELS,
  FIELD_LIST,
  type FieldType,
} from "@qub/shared";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { FieldIcon } from "./field-icon";

export function AddContentModal({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (type: FieldType) => void;
}) {
  const [search, setSearch] = React.useState("");
  const q = search.toLowerCase();
  const matches = FIELD_LIST.filter(
    (f) => f.label.toLowerCase().includes(q) || f.description.toLowerCase().includes(q),
  );

  return (
    <Modal open={open} onClose={onClose} title="Add a question" className="max-w-2xl">
      <Input
        autoFocus
        placeholder="Search question types…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-4"
      />
      <div className="space-y-5">
        {FIELD_GROUPS.map((group) => {
          const items = matches.filter((f) => f.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                {FIELD_GROUP_LABELS[group]}
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {items.map((f) => (
                  <button
                    key={f.type}
                    type="button"
                    onClick={() => {
                      onPick(f.type);
                      onClose();
                    }}
                    className="flex items-start gap-3 rounded-lg border border-line p-3 text-left hover:border-brand hover:bg-brand-50"
                  >
                    <span className="mt-0.5 text-brand">
                      <FieldIcon name={f.icon} className="h-5 w-5" />
                    </span>
                    <span>
                      <span className="block text-sm font-medium text-ink">{f.label}</span>
                      <span className="block text-xs text-muted">{f.description}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
