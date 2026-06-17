import * as React from "react";
import { Check, Pencil, Plus } from "lucide-react";
import type { ThemeDto } from "@qub/shared";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { useThemes } from "@/features/forms/hooks";
import { ThemeEditor } from "@/features/themes/ThemeEditor";
import { themeAppearanceProps, themeToCssVars } from "@/renderer/theme";
import { ThemeArtwork } from "@/renderer/ThemeArtwork";

export function ThemePicker({
  open,
  onClose,
  workspaceId,
  activeThemeId,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  activeThemeId: string | null;
  onPick: (themeId: string) => void;
}) {
  const { data: themes, isLoading } = useThemes(workspaceId);
  // undefined = editor closed; null = create; ThemeDto = edit.
  const [editor, setEditor] = React.useState<ThemeDto | null | undefined>(undefined);

  return (
    <>
      <Modal open={open} onClose={onClose} title="Themes" className="max-w-2xl">
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Spinner className="h-7 w-7" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setEditor(null)}
              className="flex h-24 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-line text-muted hover:border-brand-200 hover:text-ink"
            >
              <Plus className="h-5 w-5" />
              <span className="text-sm font-medium">New theme</span>
            </button>
            {(themes ?? []).map((theme) => (
              <ThemeSwatch
                key={theme.id}
                theme={theme}
                active={theme.id === activeThemeId}
                onClick={() => onPick(theme.id)}
                onEdit={theme.workspaceId ? () => setEditor(theme) : undefined}
              />
            ))}
          </div>
        )}
      </Modal>

      <ThemeEditor
        open={editor !== undefined}
        onClose={() => setEditor(undefined)}
        workspaceId={workspaceId}
        theme={editor ?? undefined}
        onSaved={(saved) => onPick(saved.id)}
      />
    </>
  );
}

function ThemeSwatch({
  theme,
  active,
  onClick,
  onEdit,
}: {
  theme: ThemeDto;
  active: boolean;
  onClick: () => void;
  onEdit?: () => void;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-lg border-2 ${
        active ? "border-brand" : "border-line hover:border-brand-200"
      }`}
    >
      <button type="button" onClick={onClick} className="block w-full text-left">
        <div
          className="relative flex h-24 flex-col items-start justify-center gap-1.5 overflow-hidden p-3"
          style={themeToCssVars(theme)}
          {...themeAppearanceProps(theme)}
        >
          <ThemeArtwork theme={theme} compact />
          <span className="relative z-10 text-sm font-semibold" style={{ color: theme.colors.question }}>
            {theme.name}
          </span>
          <span
            className="q-theme-button relative z-10 rounded px-2 py-0.5 text-xs"
          >
            Button
          </span>
        </div>
      </button>
      {active ? (
        <span className="absolute right-1.5 top-1.5 rounded-full bg-brand p-0.5 text-white">
          <Check className="h-3 w-3" />
        </span>
      ) : null}
      {onEdit ? (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${theme.name}`}
          title="Edit"
          className="absolute bottom-1.5 right-1.5 rounded bg-surface/90 p-1 text-muted shadow-sm hover:text-ink"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}
