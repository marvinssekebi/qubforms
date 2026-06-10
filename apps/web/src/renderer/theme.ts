import type { CSSProperties } from "react";
import type { ThemeDto } from "@qub/shared";

/**
 * Map a theme to CSS custom properties. The renderer's components read these
 * (`var(--q-question)` etc.) so a single set of components restyles entirely
 * from the form's theme — the public renderer and builder preview share them.
 */
export function themeToCssVars(theme: ThemeDto): CSSProperties {
  const fieldScale = theme.fieldSize === "sm" ? "0.9" : theme.fieldSize === "lg" ? "1.15" : "1";
  return {
    "--q-question": theme.colors.question,
    "--q-answer": theme.colors.answer,
    "--q-button": theme.colors.button,
    "--q-button-text": theme.colors.buttonText,
    "--q-background": theme.colors.background,
    "--q-radius": `${theme.cornerRadius}px`,
    "--q-scale": fieldScale,
    fontFamily: `${theme.fontFamily}, Inter, system-ui, sans-serif`,
    color: theme.colors.question,
    background: theme.colors.background,
  } as CSSProperties;
}

export const ALIGN_CLASS: Record<ThemeDto["alignment"], string> = {
  left: "text-left items-start",
  center: "text-center items-center",
};
