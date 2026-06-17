import { Plus, Trash2 } from "lucide-react";
import { nextChoiceId, type Choice } from "@qub/shared";
import { Input } from "@/components/ui/input";
import { ImageUploadInput } from "@/components/ui/image-upload-input";

export function ChoicesEditor({
  label = "Choices",
  choices,
  showImage = false,
  minCount = 1,
  onChange,
}: {
  label?: string;
  choices: Choice[];
  showImage?: boolean;
  minCount?: number;
  onChange: (choices: Choice[]) => void;
}) {
  function update(id: string, patch: Partial<Choice>) {
    onChange(choices.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }
  function add() {
    onChange([...choices, { id: nextChoiceId(), label: `Choice ${choices.length + 1}` }]);
  }
  function remove(id: string) {
    if (choices.length <= minCount) return;
    onChange(choices.filter((c) => c.id !== id));
  }

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      <div className="space-y-2">
        {choices.map((c) => (
          <div key={c.id} className="space-y-1">
            <div className="flex items-center gap-1.5">
              <Input
                value={c.label}
                onChange={(e) => update(c.id, { label: e.target.value })}
                className="h-9"
              />
              <button
                type="button"
                onClick={() => remove(c.id)}
                disabled={choices.length <= minCount}
                aria-label="Remove choice"
                className="rounded p-2 text-muted hover:bg-canvas hover:text-red-600 disabled:opacity-30"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            {showImage ? (
              <ImageUploadInput
                value={c.imageUrl ?? null}
                preview
                allowUrl
                compact
                onChange={(url) => update(c.id, { imageUrl: url })}
              />
            ) : null}
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={add}
        className="mt-2 flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
      >
        <Plus className="h-4 w-4" /> Add choice
      </button>
    </div>
  );
}
