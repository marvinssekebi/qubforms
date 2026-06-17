import * as React from "react";
import type { CreateThemeInput, ThemeColors, ThemeDto } from "@qub/shared";
import {
  DEFAULT_THEME_APPEARANCE,
  FIELD_SIZES,
  FONT_FAMILIES,
  THEME_ALIGNMENTS,
  THEME_ARTWORK_INTENSITIES,
  THEME_ARTWORK_PLACEMENTS,
  THEME_ARTWORK_STYLES,
  THEME_BACKGROUND_STYLES,
  THEME_BORDER_STYLES,
  THEME_BUTTON_STYLES,
  THEME_CHOICE_STYLES,
  THEME_MOTION_STYLES,
  THEME_SHADOW_STYLES,
  THEME_SPACING_STYLES,
  THEME_SURFACE_STYLES,
  contrastRatio,
  wcagLevel,
} from "@qub/shared";
import { THEME_PRESETS, type ThemePreset } from "./presets";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImageUploadInput } from "@/components/ui/image-upload-input";
import { themeAppearanceProps, themeToCssVars } from "@/renderer/theme";
import { useCreateTheme, useUpdateTheme } from "@/features/forms/hooks";
import { ThemeArtwork } from "@/renderer/ThemeArtwork";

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
  appearance: DEFAULT_THEME_APPEARANCE,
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
    appearance: { ...DEFAULT_THEME_APPEARANCE, ...t.appearance },
  };
}

const COLOR_FIELDS: { key: keyof ThemeColors; label: string }[] = [
  { key: "background", label: "Background" },
  { key: "question", label: "Question text" },
  { key: "answer", label: "Answer text" },
  { key: "button", label: "Button" },
  { key: "buttonText", label: "Button text" },
];

/** Text/background pairs the contrast checker reports on. */
const CONTRAST_PAIRS: { label: string; fg: keyof ThemeColors; bg: keyof ThemeColors }[] = [
  { label: "Question", fg: "question", bg: "background" },
  { label: "Answer", fg: "answer", bg: "background" },
  { label: "Button", fg: "buttonText", bg: "button" },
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
  function applyPreset(preset: ThemePreset) {
    setDraft((d) => ({
      ...d,
      fontFamily: preset.fontFamily,
      colors: { ...preset.colors },
      alignment: preset.alignment,
      fieldSize: preset.fieldSize,
      cornerRadius: preset.cornerRadius,
      appearance: { ...preset.appearance },
    }));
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
    <Modal open={open} onClose={onClose} title={isEdit ? "Edit theme" : "New theme"} className="max-w-5xl">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]">
        {/* Controls */}
        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-ink">Name</span>
            <Input value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={60} />
          </label>

          <div className="space-y-1.5">
            <span className="text-sm font-medium text-ink">Choose a visual direction</span>
            <div className="grid grid-cols-2 gap-2">
              {THEME_PRESETS.map((preset) => (
                <PresetCard
                  key={preset.name}
                  preset={preset}
                  workspaceId={workspaceId}
                  onClick={() => applyPreset(preset)}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {COLOR_FIELDS.map(({ key, label }) => (
              <ColorField key={key} label={label} value={draft.colors[key]} onChange={(v) => setColor(key, v)} />
            ))}
          </div>

          <div className="space-y-1.5">
            <span className="text-sm font-medium text-ink">Contrast</span>
            <div className="flex flex-wrap gap-2">
              {CONTRAST_PAIRS.map(({ label, fg, bg }) => {
                const ratio = contrastRatio(draft.colors[fg], draft.colors[bg]);
                const level = wcagLevel(ratio);
                const okColors = { background: "#f0fdf4", color: "#15803d" };
                const warnColors = { background: "#fffbeb", color: "#b45309" };
                return (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
                    style={level === "fail" ? warnColors : okColors}
                    title={`${label} text on its background`}
                  >
                    {label} {ratio.toFixed(1)}:1 {level === "fail" ? "⚠ Low" : `✓ ${level}`}
                  </span>
                );
              })}
            </div>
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

          <div className="rounded-xl border border-line bg-canvas/60 p-3">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted">Visual character</p>
            <div className="space-y-4">
              <ArtworkPicker
                theme={previewTheme}
                value={draft.appearance.artworkStyle}
                onChange={(v) => set("appearance", { ...draft.appearance, artworkStyle: v })}
              />
              {draft.appearance.artworkStyle !== "none" ? (
                <>
                  <Segmented label="Artwork placement" options={THEME_ARTWORK_PLACEMENTS} value={draft.appearance.artworkPlacement} onChange={(v) => set("appearance", { ...draft.appearance, artworkPlacement: v })} />
                  <Segmented label="Artwork intensity" options={THEME_ARTWORK_INTENSITIES} value={draft.appearance.artworkIntensity} onChange={(v) => set("appearance", { ...draft.appearance, artworkIntensity: v })} />
                </>
              ) : null}
              <Segmented label="Background" options={THEME_BACKGROUND_STYLES} value={draft.appearance.backgroundStyle} onChange={(v) => set("appearance", { ...draft.appearance, backgroundStyle: v })} />
              <Segmented label="Content surface" options={THEME_SURFACE_STYLES} value={draft.appearance.surfaceStyle} onChange={(v) => set("appearance", { ...draft.appearance, surfaceStyle: v })} />
              <Segmented label="Choices" options={THEME_CHOICE_STYLES} value={draft.appearance.choiceStyle} onChange={(v) => set("appearance", { ...draft.appearance, choiceStyle: v })} />
              <Segmented label="Buttons" options={THEME_BUTTON_STYLES} value={draft.appearance.buttonStyle} onChange={(v) => set("appearance", { ...draft.appearance, buttonStyle: v })} />
              <Segmented label="Borders" options={THEME_BORDER_STYLES} value={draft.appearance.borderStyle} onChange={(v) => set("appearance", { ...draft.appearance, borderStyle: v })} />
              <Segmented label="Shadows" options={THEME_SHADOW_STYLES} value={draft.appearance.shadowStyle} onChange={(v) => set("appearance", { ...draft.appearance, shadowStyle: v })} />
              <Segmented label="Spacing" options={THEME_SPACING_STYLES} value={draft.appearance.spacing} onChange={(v) => set("appearance", { ...draft.appearance, spacing: v })} />
              <Segmented label="Motion" options={THEME_MOTION_STYLES} value={draft.appearance.motion} onChange={(v) => set("appearance", { ...draft.appearance, motion: v })} />
            </div>
          </div>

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
            <ImageUploadInput
              value={draft.backgroundImageUrl ?? null}
              kind="theme_background"
              onChange={(url) => set("backgroundImageUrl", url)}
            />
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
            className={
              "relative flex min-h-[16rem] flex-col gap-3 overflow-hidden rounded-card border border-line p-5 " +
              (draft.alignment === "center" ? "items-center text-center" : "items-start text-left")
            }
            style={themeToCssVars(previewTheme)}
            {...themeAppearanceProps(previewTheme)}
          >
            <ThemeArtwork theme={previewTheme} />
            {/* progress bar */}
            <div className="h-1 w-full overflow-hidden rounded-full" style={{ background: "color-mix(in srgb, var(--q-answer) 25%, transparent)" }}>
              <div className="h-full w-1/3 rounded-full" style={{ background: "var(--q-answer)" }} />
            </div>
            <div className="q-theme-surface w-full">
            <p className="text-lg font-semibold" style={{ color: "var(--q-question)" }}>
              How did we do?
            </p>
            <div className="mt-3 flex w-full flex-col gap-2">
              {[
                { letter: "A", label: "Loved it", selected: true },
                { letter: "B", label: "It was fine", selected: false },
                { letter: "C", label: "Not great", selected: false },
              ].map((opt) => (
                <div
                  key={opt.letter}
                  className={`q-theme-choice flex items-center gap-2 rounded-[var(--q-radius)] px-3 py-2 text-sm ${opt.selected ? "q-theme-choice-selected" : ""}`}
                >
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded border text-[10px] font-semibold"
                    style={{ borderColor: "var(--q-answer)", color: "var(--q-answer)" }}
                  >
                    {opt.letter}
                  </span>
                  {opt.label}
                </div>
              ))}
            </div>
            <button
              type="button"
              className="q-theme-button mt-3 rounded-[var(--q-radius)] px-4 py-2 text-sm font-semibold"
            >
              OK
            </button>
            </div>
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

/** Color picker + editable hex field. Keeps a local text buffer so the user can
 *  type intermediate (invalid) values; commits to the draft only on valid hex. */
function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  const [text, setText] = React.useState(value);
  React.useEffect(() => setText(value), [value]);
  function onText(v: string) {
    setText(v);
    const norm = (v.startsWith("#") ? v : `#${v}`).toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(norm)) onChange(norm);
  }
  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 w-10 shrink-0 cursor-pointer rounded border border-line bg-surface"
        aria-label={label}
      />
      <input
        type="text"
        value={text}
        onChange={(e) => onText(e.target.value)}
        spellCheck={false}
        maxLength={7}
        aria-label={`${label} hex`}
        className="h-8 w-[4.5rem] rounded border border-line bg-surface px-1.5 font-mono text-xs uppercase"
      />
      <span className="truncate text-sm text-ink">{label}</span>
    </div>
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
      <div className="flex flex-wrap rounded-lg border border-line p-0.5 text-sm">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={
              "min-w-[5.25rem] flex-1 rounded-md px-2 py-1.5 font-medium capitalize " +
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

function ArtworkPicker({
  theme,
  value,
  onChange,
}: {
  theme: ThemeDto;
  value: CreateThemeInput["appearance"]["artworkStyle"];
  onChange: (value: CreateThemeInput["appearance"]["artworkStyle"]) => void;
}) {
  const labels: Record<CreateThemeInput["appearance"]["artworkStyle"], string> = {
    none: "None",
    "line-orb": "Line orb",
    landscape: "Landscape",
    organic: "Organic",
    botanical: "Botanical",
    constellation: "Constellation",
  };
  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium text-ink">Decorative artwork</span>
      <div className="grid grid-cols-3 gap-2">
        {THEME_ARTWORK_STYLES.map((style) => {
          const sample: ThemeDto = {
            ...theme,
            appearance: {
              ...theme.appearance,
              artworkStyle: style,
              artworkPlacement: "full",
              artworkIntensity: "bold",
            },
          };
          return (
            <button
              key={style}
              type="button"
              onClick={() => onChange(style)}
              className={`overflow-hidden rounded-lg border text-left ${
                value === style ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink/30"
              }`}
            >
              <span
                className="relative block h-16 overflow-hidden"
                style={themeToCssVars(sample)}
                {...themeAppearanceProps(sample)}
              >
                <ThemeArtwork theme={sample} compact />
                {style === "none" ? (
                  <span className="absolute inset-0 grid place-items-center text-lg text-muted/50">-</span>
                ) : null}
              </span>
              <span className="block truncate bg-white px-2 py-1 text-[10px] font-medium text-ink">
                {labels[style]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PresetCard({
  preset,
  workspaceId,
  onClick,
}: {
  preset: ThemePreset;
  workspaceId: string;
  onClick: () => void;
}) {
  const sample: ThemeDto = {
    id: `preset-${preset.name}`,
    workspaceId,
    backgroundImageUrl: null,
    backgroundBrightness: 0,
    ...preset,
  };
  return (
    <button
      type="button"
      onClick={onClick}
      title={preset.name}
      className="group min-w-0 overflow-hidden rounded-xl border border-line text-left hover:border-ink/25 hover:bg-canvas"
    >
      <span
        className="relative block h-20 overflow-hidden"
        style={themeToCssVars(sample)}
        {...themeAppearanceProps(sample)}
      >
        <ThemeArtwork theme={sample} compact />
        <span className="absolute inset-x-3 bottom-2 z-10 truncate text-xs font-semibold" style={{ color: preset.colors.question }}>
          {preset.name}
        </span>
      </span>
      <span className="block px-2 py-1.5 text-[10px] leading-4 text-muted">{preset.description}</span>
    </button>
  );
}
