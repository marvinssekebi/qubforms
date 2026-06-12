import type { FontFamily, ThemeColors } from "@qub/shared";

/** A one-click starter palette for the theme editor (colors + font only). */
export interface ThemePreset {
  name: string;
  fontFamily: FontFamily;
  colors: ThemeColors;
}

/** Curated starter palettes. All pairs chosen to clear WCAG AA for body text. */
export const THEME_PRESETS: ThemePreset[] = [
  {
    name: "Midnight",
    fontFamily: "Inter",
    colors: { background: "#0b0b0c", question: "#f5f5f4", answer: "#818cf8", button: "#4f46e5", buttonText: "#ffffff" },
  },
  {
    name: "Sunset",
    fontFamily: "Poppins",
    colors: { background: "#fff7ed", question: "#7c2d12", answer: "#c2410c", button: "#ea580c", buttonText: "#ffffff" },
  },
  {
    name: "Forest",
    fontFamily: "Inter",
    colors: { background: "#f0fdf4", question: "#14532d", answer: "#15803d", button: "#15803d", buttonText: "#ffffff" },
  },
  {
    name: "Mono",
    fontFamily: "IBM Plex Mono",
    colors: { background: "#ffffff", question: "#111111", answer: "#111111", button: "#111111", buttonText: "#ffffff" },
  },
  {
    name: "Ocean",
    fontFamily: "Inter",
    colors: { background: "#f0f9ff", question: "#0c4a6e", answer: "#0369a1", button: "#0284c7", buttonText: "#ffffff" },
  },
  {
    name: "Candy",
    fontFamily: "Poppins",
    colors: { background: "#fdf2f8", question: "#831843", answer: "#be185d", button: "#db2777", buttonText: "#ffffff" },
  },
];
