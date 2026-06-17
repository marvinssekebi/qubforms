import type { CSSProperties } from "react";
import { DEFAULT_THEME_APPEARANCE, type ThemeDto } from "@qub/shared";

/**
 * Map a theme to CSS custom properties. The renderer's components read these
 * (`var(--q-question)` etc.) so a single set of components restyles entirely
 * from the form's theme — the public renderer and builder preview share them.
 */
export function themeToCssVars(theme: ThemeDto): CSSProperties {
  const fieldScale = theme.fieldSize === "sm" ? "0.9" : theme.fieldSize === "lg" ? "1.15" : "1";
  const appearance = { ...DEFAULT_THEME_APPEARANCE, ...theme.appearance };
  const borderWidth =
    appearance.borderStyle === "none" ? "0px" : appearance.borderStyle === "bold" ? "3px" : "1px";
  const shadow =
    appearance.shadowStyle === "dramatic"
      ? "10px 12px 0 color-mix(in srgb, var(--q-question) 22%, transparent)"
      : appearance.shadowStyle === "soft"
        ? "0 18px 50px color-mix(in srgb, var(--q-question) 14%, transparent)"
        : "none";
  const spacing =
    appearance.spacing === "compact" ? "0.75" : appearance.spacing === "airy" ? "1.22" : "1";
  return {
    "--q-question": theme.colors.question,
    "--q-answer": theme.colors.answer,
    "--q-button": theme.colors.button,
    "--q-button-text": theme.colors.buttonText,
    "--q-background": theme.colors.background,
    "--q-radius": `${theme.cornerRadius}px`,
    "--q-scale": fieldScale,
    "--q-border-width": borderWidth,
    "--q-shadow": shadow,
    "--q-spacing": spacing,
    "--q-button-bg":
      appearance.buttonStyle === "outline" ? "transparent" : appearance.buttonStyle === "soft"
        ? "color-mix(in srgb, var(--q-button) 18%, transparent)"
        : "var(--q-button)",
    "--q-button-color":
      appearance.buttonStyle === "solid" ? "var(--q-button-text)" : "var(--q-button)",
    "--q-button-border":
      appearance.buttonStyle === "outline" ? "var(--q-border-width) solid var(--q-button)" : "0",
    "--q-choice-bg":
      appearance.choiceStyle === "solid"
        ? "var(--q-answer)"
        : appearance.choiceStyle === "soft"
          ? "color-mix(in srgb, var(--q-answer) 13%, transparent)"
          : "transparent",
    "--q-choice-color":
      appearance.choiceStyle === "solid" ? "var(--q-button-text)" : "var(--q-question)",
    "--q-choice-border":
      appearance.choiceStyle === "minimal"
        ? "0 0 1px 0"
        : `var(--q-border-width) solid var(--q-answer)`,
    "--q-surface-bg":
      appearance.surfaceStyle === "glass"
        ? "color-mix(in srgb, var(--q-background) 62%, transparent)"
        : appearance.surfaceStyle === "card"
          ? "color-mix(in srgb, var(--q-background) 88%, white)"
          : "transparent",
    "--q-background-image": theme.backgroundImageUrl ? `url("${theme.backgroundImageUrl}")` : "none",
    fontFamily: `${theme.fontFamily}, "DM Sans", system-ui, sans-serif`,
    color: theme.colors.question,
    background: theme.colors.background,
  } as CSSProperties;
}

export function themeAppearanceProps(theme: ThemeDto) {
  const appearance = { ...DEFAULT_THEME_APPEARANCE, ...theme.appearance };
  return {
    "data-background-style": appearance.backgroundStyle,
    "data-surface-style": appearance.surfaceStyle,
    "data-choice-style": appearance.choiceStyle,
    "data-motion-style": appearance.motion,
  };
}

export const ALIGN_CLASS: Record<ThemeDto["alignment"], string> = {
  left: "text-left items-start",
  center: "text-center items-center",
};
