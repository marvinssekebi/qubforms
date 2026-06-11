import * as React from "react";
import { Upload, X } from "lucide-react";
import type { CreateThemeInput, ThemeColors, ThemeDto } from "@qub/shared";
import { FONT_FAMILIES, FIELD_SIZES, THEME_ALIGNMENTS } from "@qub/shared";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { themeToCssVars } from "@/renderer/theme";
import { uploadFile } from "@/lib/upload";
import { useCreateTheme, useUpdateTheme } from "@/features/forms/hooks";
import { toast } from "sonner";

const DEFAULT_DRAFT: CreateThemeInput = {
  name: "Custom theme",
  fontFamily: "Inter",
  colors: {
    question: "#0b0b0c",
    answer: "#4f46e5",
    button: "#4f46e5",
    buttonText: "#ffffff",
    background: "#ffffff",
  },
  alignment: "center",
  fieldSize: "md",
  cornerRadius: 8,
  backgroundImageUrl: null,
  backgroundBrightness: 0,
};

function draftFromTheme(t: ThemeDto): CreateThemeInput {
  return {
    name: t.name,
    fontFamily: t.fontFamily as CreateThemeInput["fontFamily"],
    colors: t.colors,
    alignment: t.alignment,
    fieldSize: t.fieldSize,
    cornerRadius: t.cornerRadius,
    backgroundImageUrl: t.backgroundImageUrl,
    backgroundBrightness: t.backgroundBrightness,
  };
}

const COLOR_FIELDS: { key: keyof ThemeColors; label: string }[] = [
  { key: "background", label: "Background" },
  { key: "question", label: "Question text" },
  { key: "answer", label: "Answer text" },
  { key: "button", label: "Button" },
  { key: "buttonText", label: "Button text" },
];

export function ThemeEditor({
  open,
  onClose,
  workspaceId,
  theme,
  seedFrom,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  /** Present = EDIT this theme (PATCH). */
  theme?: ThemeDto | null;
  /** Present (and no `theme`) = CREATE a new theme seeded from these values. */
  seedFrom?: ThemeDto | null;
  onSaved?: (theme: ThemeDto) => void;
}) {
  const [draft, setDraft] = React.useState<CreateThemeInput>(DEFAULT_DRAFT);
  const [uploading, setUploading] = React.useState(false);
  const createTheme = useCreateTheme(workspaceId);
  const updateTheme = useUpdateTheme(workspaceId);
  const isEdit = !!theme;

  // Reseed the draft when the editor opens: edit target wins, else duplicate
  // seed, else a blank default. `seedFrom` never makes it an edit.
  React.useEffect(() => {
    if (!open) return;
    if (theme) setDraft(draftFromTheme(theme));
    else if (seedFrom) setDraft(draftFromTheme(seedFrom));
    else setDraft(DEFAULT_DRAFT);
  }, [open, theme, seedFrom]);

  function set<K extends keyof CreateThemeInput>(key: K, value: CreateThemeInput[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }
  function setColor(key: keyof ThemeColors, value: string) {
    setDraft((d) => ({ ...d, colors: { ...d.colors, [key]: value } }));
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const result = await uploadFile(file, { kind: "theme_background", authed: true });
      set("backgroundImageUrl", result.url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    const saved = isEdit
      ? await updateTheme.mutateAsync({ themeId: theme!.id, patch: draft })
      : await createTheme.mutateAsync(draft);
    onSaved?.(saved);
    onClose();
  }

  const saving = createTheme.isPending || updateTheme.isPending;
  // Preview reuses the renderer's CSS-variable mapping. ThemeDto-shaped object.
  const previewTheme: ThemeDto = {
    id: theme?.id ?? "preview",
    workspaceId,
    ...draft,
  };

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? "Edit theme" : "New theme"} className="max-w-3xl">
      <div className="grid gap-5 sm:grid-cols-[1fr_minmax(0,18rem)]">
        {/* Controls */}
        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-ink">Name</span>
            <Input value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={60} />
          </label>

          <div className="grid grid-cols-2 gap-3">
            {COLOR_FIELDS.map(({ key, label }) => (
              <label key={key} className="flex items-center gap-2">
                <input
                  type="color"
                  value={draft.colors[key]}
                  onChange={(e) => setColor(key, e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border border-line bg-surface"
                  aria-label={label}
                />
                <span className="text-sm text-ink">{label}</span>
              </label>
            ))}
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-ink">Font</span>
            <select
              value={draft.fontFamily}
              onChange={(e) => set("fontFamily", e.target.value as CreateThemeInput["fontFamily"])}
              className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-sm"
            >
              {FONT_FAMILIES.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </label>

          <Segmented
            label="Alignment"
            options={THEME_ALIGNMENTS}
            value={draft.alignment}
            onChange={(v) => set("alignment", v)}
          />
          <Segmented
            label="Field size"
            options={FIELD_SIZES}
            value={draft.fieldSize}
            onChange={(v) => set("fieldSize", v)}
          />

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-ink">Corner radius: {draft.cornerRadius}px</span>
            <input
              type="range"
              min={0}
              max={32}
              value={draft.cornerRadius}
              onChange={(e) => set("cornerRadius", Number(e.target.value))}
              className="w-full"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-sm font-medium text-ink">Background image</span>
            <div className="flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-canvas">
                <Upload className="h-4 w-4" />
                {uploading ? "Uploading…" : draft.backgroundImageUrl ? "Replace" : "Upload"}
                <input type="file" accept="image/*" onChange={onUpload} className="hidden" />
              </label>
              {draft.backgroundImageUrl ? (
                <button
                  type="button"
                  onClick={() => set("backgroundImageUrl", null)}
                  className="inline-flex items-center gap-1 text-sm text-muted hover:text-red-600"
                >
                  <X className="h-4 w-4" /> Remove
                </button>
              ) : null}
            </div>
            {draft.backgroundImageUrl ? (
              <label className="block space-y-1 pt-1">
                <span className="text-xs text-muted">Brightness: {draft.backgroundBrightness}</span>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  value={draft.backgroundBrightness}
                  onChange={(e) => set("backgroundBrightness", Number(e.target.value))}
                  className="w-full"
                />
              </label>
            ) : null}
          </div>
        </div>

        {/* Live preview */}
        <div className="space-y-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted">Preview</span>
          <div
            className="flex min-h-[16rem] flex-col items-start justify-center gap-3 overflow-hidden rounded-card border border-line p-5"
            style={themeToCssVars(previewTheme)}
          >
            <p className="text-lg font-semibold" style={{ color: "var(--q-question)" }}>
              How happy are you?
            </p>
            <p className="text-sm" style={{ color: "var(--q-answer)" }}>
              Type your answer…
            </p>
            <button
              type="button"
              className="rounded-[var(--q-radius)] px-4 py-2 text-sm font-semibold"
              style={{ background: "var(--q-button)", color: "var(--q-button-text)" }}
            >
              OK
            </button>
          </div>
        </div>
      </div>

      <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={saving || !draft.name.trim()}>
          {saving ? "Saving…" : isEdit ? "Save changes" : "Create theme"}
        </Button>
      </div>
    </Modal>
  );
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      <div className="flex rounded-lg border border-line p-0.5 text-sm">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={
              "flex-1 rounded-md px-3 py-1.5 font-medium capitalize " +
              (value === opt ? "bg-ink text-white" : "text-muted hover:text-ink")
            }
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
