import { Check } from "lucide-react";
import type { ThemeDto } from "@qub/shared";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { useThemes } from "@/features/forms/hooks";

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

  return (
    <Modal open={open} onClose={onClose} title="Themes" className="max-w-2xl">
      {isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner className="h-7 w-7" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {(themes ?? []).map((theme) => (
            <ThemeSwatch
              key={theme.id}
              theme={theme}
              active={theme.id === activeThemeId}
              onClick={() => onPick(theme.id)}
            />
          ))}
        </div>
      )}
    </Modal>
  );
}

function ThemeSwatch({
  theme,
  active,
  onClick,
}: {
  theme: ThemeDto;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative overflow-hidden rounded-lg border-2 text-left ${
        active ? "border-brand" : "border-line hover:border-brand-200"
      }`}
    >
      <div
        className="flex h-24 flex-col items-start justify-center gap-1.5 p-3"
        style={{ background: theme.colors.background, fontFamily: theme.fontFamily }}
      >
        <span className="text-sm font-semibold" style={{ color: theme.colors.question }}>
          {theme.name}
        </span>
        <span
          className="rounded px-2 py-0.5 text-xs"
          style={{ background: theme.colors.button, color: theme.colors.buttonText }}
        >
          Button
        </span>
      </div>
      {active ? (
        <span className="absolute right-1.5 top-1.5 rounded-full bg-brand p-0.5 text-white">
          <Check className="h-3 w-3" />
        </span>
      ) : null}
    </button>
  );
}
