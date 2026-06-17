import * as React from "react";
import { Monitor, Smartphone } from "lucide-react";
import type { AnswerValue, FormDetailDto } from "@qub/shared";
import { cn } from "@/lib/cn";
import { themeAppearanceProps, themeToCssVars, ALIGN_CLASS } from "@/renderer/theme";
import { QuestionView } from "@/renderer/QuestionView";
import { PoweredByBadge } from "@/components/brand/PoweredByBadge";
import { ThemeArtwork } from "@/renderer/ThemeArtwork";
import type { Selection } from "./FieldList";

export function CenterPreview({
  form,
  selection,
}: {
  form: FormDetailDto;
  selection: Selection;
}) {
  const [device, setDevice] = React.useState<"desktop" | "mobile">("desktop");
  // Ephemeral preview answers (never persisted).
  const [values, setValues] = React.useState<Record<string, AnswerValue | null>>({});
  const theme = form.theme;

  const fieldIndex =
    selection.kind === "field" ? form.fields.findIndex((f) => f.id === selection.id) : -1;
  const field = fieldIndex >= 0 ? form.fields[fieldIndex] : undefined;

  return (
    <div className="flex h-full flex-col bg-canvas">
      <div className="flex justify-center gap-1 border-b border-line bg-surface py-2">
        <DeviceButton active={device === "desktop"} onClick={() => setDevice("desktop")}>
          <Monitor className="h-4 w-4" />
        </DeviceButton>
        <DeviceButton active={device === "mobile"} onClick={() => setDevice("mobile")}>
          <Smartphone className="h-4 w-4" />
        </DeviceButton>
      </div>

      <div className="flex flex-1 items-center justify-center overflow-auto p-5 xl:p-8">
        <div
          className={cn(
            "relative flex min-h-[420px] w-full items-center justify-center overflow-hidden rounded-2xl border border-line p-8 shadow-pop transition-all xl:p-12",
            device === "mobile" ? "max-w-sm" : "max-w-3xl",
          )}
          style={themeToCssVars(theme)}
          {...themeAppearanceProps(theme)}
        >
          <ThemeArtwork theme={theme} />
          <div className="q-theme-surface w-full">
            {selection.kind === "welcome" ? (
              <ScreenPreview
                align={theme.alignment}
                title={form.welcomeScreen?.title || "Welcome!"}
                description={form.welcomeScreen?.description}
                buttonText={form.welcomeScreen?.buttonText || "Start"}
              />
            ) : selection.kind === "ending" ? (
              <ScreenPreview
                align={theme.alignment}
                title={form.endings.find((e) => e.id === selection.id)?.title || "Thank you!"}
                description={form.endings.find((e) => e.id === selection.id)?.description}
                buttonText={form.endings.find((e) => e.id === selection.id)?.buttonText || "Create your own"}
              />
            ) : field ? (
              <QuestionView
                field={field}
                index={fieldIndex}
                theme={theme}
                value={values[field.id] ?? null}
                onChange={(v) => setValues((prev) => ({ ...prev, [field.id]: v }))}
              />
            ) : (
              <p className="opacity-50">Select a question to preview it.</p>
            )}
          </div>

          <div className="absolute bottom-3 right-3">
            <PoweredByBadge show={form.settings.showQubFormsBranding} />
          </div>
        </div>
      </div>
    </div>
  );
}

function ScreenPreview({
  align,
  title,
  description,
  buttonText,
}: {
  align: "left" | "center";
  title: string;
  description?: string | null;
  buttonText: string;
}) {
  return (
    <div className={cn("mx-auto flex max-w-xl flex-col gap-4", ALIGN_CLASS[align])}>
      <h1 className="text-4xl font-bold" style={{ color: "var(--q-question)" }}>
        {title}
      </h1>
      {description ? (
        <p className="text-lg opacity-70" style={{ color: "var(--q-question)" }}>
          {description}
        </p>
      ) : null}
      <button
        type="button"
        className="q-theme-button self-start rounded-[var(--q-radius)] px-6 py-2.5 font-semibold"
      >
        {buttonText}
      </button>
    </div>
  );
}

function DeviceButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("rounded-lg p-2", active ? "bg-ink text-white shadow-sm" : "text-muted hover:bg-black/[0.055]")}
    >
      {children}
    </button>
  );
}
