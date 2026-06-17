import { and, eq, isNull, or } from "drizzle-orm";
import {
  DEFAULT_THEME_APPEARANCE,
  type CreateThemeInput,
  type ThemeAppearance,
  type ThemeColors,
  type ThemeDto,
  type UpdateThemeInput,
} from "@qub/shared";
import { db } from "../db/client";
import { themes } from "../db/schema/index";
import { assertOwnedTheme } from "./theme.guard";

type ThemeRow = typeof themes.$inferSelect;

interface BuiltinTheme {
  name: string;
  fontFamily: string;
  colors: ThemeColors;
  alignment: "left" | "center";
  cornerRadius: number;
  appearance: ThemeAppearance;
}

const look = (patch: Partial<ThemeAppearance>): ThemeAppearance => ({
  ...DEFAULT_THEME_APPEARANCE,
  ...patch,
});

/** Built-in gallery themes are complete visual concepts, not just palettes. */
export const BUILTIN_THEMES: BuiltinTheme[] = [
  { name: "Conversational", fontFamily: "DM Sans", alignment: "left", cornerRadius: 10, appearance: look({ spacing: "airy" }), colors: { question: "#252525", answer: "#6656e8", button: "#252525", buttonText: "#ffffff", background: "#f7f7f5" } },
  { name: "Electric Orbit", fontFamily: "DM Sans", alignment: "left", cornerRadius: 18, appearance: look({ backgroundStyle: "grid", surfaceStyle: "open", choiceStyle: "minimal", buttonStyle: "soft", spacing: "airy", motion: "subtle", artworkStyle: "line-orb", artworkPlacement: "top-right", artworkIntensity: "bold" }), colors: { question: "#fff8f2", answer: "#ffb7a5", button: "#ffb7a5", buttonText: "#202e91", background: "#202e91" } },
  { name: "Sand Dunes", fontFamily: "DM Sans", alignment: "left", cornerRadius: 22, appearance: look({ surfaceStyle: "open", choiceStyle: "soft", buttonStyle: "soft", borderStyle: "none", spacing: "airy", motion: "subtle", artworkStyle: "landscape", artworkPlacement: "full", artworkIntensity: "bold" }), colors: { question: "#29261f", answer: "#7b6848", button: "#29261f", buttonText: "#fffaf0", background: "#f8bc62" } },
  { name: "Botanical Confetti", fontFamily: "DM Sans", alignment: "left", cornerRadius: 16, appearance: look({ surfaceStyle: "open", choiceStyle: "soft", buttonStyle: "soft", spacing: "airy", motion: "playful", artworkStyle: "botanical", artworkPlacement: "bottom-left", artworkIntensity: "bold" }), colors: { question: "#17140f", answer: "#8e8ce1", button: "#17140f", buttonText: "#ffffff", background: "#fbf8f1" } },
  { name: "Dreamscape", fontFamily: "Bricolage Grotesque", alignment: "center", cornerRadius: 24, appearance: look({ backgroundStyle: "mesh", surfaceStyle: "glass", choiceStyle: "soft", buttonStyle: "soft", shadowStyle: "dramatic", spacing: "airy", motion: "playful", artworkStyle: "line-orb", artworkPlacement: "top-right", artworkIntensity: "bold" }), colors: { question: "#24133f", answer: "#7c3aed", button: "#f472b6", buttonText: "#2b1237", background: "#f5eaff" } },
  { name: "Editorial", fontFamily: "Playfair Display", alignment: "left", cornerRadius: 2, appearance: look({ surfaceStyle: "card", choiceStyle: "minimal", buttonStyle: "outline", shadowStyle: "soft", spacing: "airy", artworkStyle: "botanical", artworkPlacement: "bottom-left", artworkIntensity: "subtle" }), colors: { question: "#201d19", answer: "#9b302b", button: "#201d19", buttonText: "#fffdf7", background: "#eee7da" } },
  { name: "Neo Brutal", fontFamily: "Bricolage Grotesque", alignment: "left", cornerRadius: 0, appearance: look({ backgroundStyle: "grid", surfaceStyle: "card", choiceStyle: "solid", borderStyle: "bold", shadowStyle: "dramatic", motion: "playful", artworkStyle: "constellation", artworkPlacement: "full" }), colors: { question: "#111111", answer: "#111111", button: "#ff5c35", buttonText: "#111111", background: "#ffd84d" } },
  { name: "Night Signal", fontFamily: "IBM Plex Mono", alignment: "left", cornerRadius: 4, appearance: look({ backgroundStyle: "grid", surfaceStyle: "glass", choiceStyle: "minimal", buttonStyle: "outline", shadowStyle: "soft", spacing: "compact", artworkStyle: "constellation", artworkPlacement: "full", artworkIntensity: "subtle" }), colors: { question: "#e8fff1", answer: "#47f59d", button: "#47f59d", buttonText: "#07140d", background: "#07140d" } },
  { name: "Sunset Poster", fontFamily: "Poppins", alignment: "center", cornerRadius: 18, appearance: look({ backgroundStyle: "gradient", surfaceStyle: "card", choiceStyle: "soft", borderStyle: "none", shadowStyle: "dramatic", motion: "playful", artworkStyle: "landscape", artworkPlacement: "full", artworkIntensity: "bold" }), colors: { question: "#3d1635", answer: "#bd2859", button: "#4d1b48", buttonText: "#fff8ea", background: "#ffb36b" } },
  { name: "Quiet Luxury", fontFamily: "Fraunces", alignment: "center", cornerRadius: 30, appearance: look({ backgroundStyle: "spotlight", surfaceStyle: "glass", choiceStyle: "minimal", buttonStyle: "soft", shadowStyle: "soft", spacing: "airy", artworkStyle: "botanical", artworkPlacement: "bottom-right" }), colors: { question: "#203127", answer: "#7a6548", button: "#d9c7a5", buttonText: "#203127", background: "#e8eee8" } },
  { name: "Candy Pop", fontFamily: "Bricolage Grotesque", alignment: "center", cornerRadius: 20, appearance: look({ backgroundStyle: "mesh", choiceStyle: "solid", borderStyle: "bold", shadowStyle: "dramatic", motion: "playful", artworkStyle: "organic", artworkPlacement: "full" }), colors: { question: "#3c165f", answer: "#6d35d5", button: "#ffdc3d", buttonText: "#3c165f", background: "#f9d7ff" } },
  { name: "Blueprint", fontFamily: "IBM Plex Mono", alignment: "left", cornerRadius: 0, appearance: look({ backgroundStyle: "grid", buttonStyle: "outline", spacing: "compact", motion: "none", artworkStyle: "line-orb", artworkPlacement: "top-right", artworkIntensity: "subtle" }), colors: { question: "#eef7ff", answer: "#8fcbff", button: "#eef7ff", buttonText: "#073768", background: "#073768" } },
  { name: "Paper Notes", fontFamily: "DM Sans", alignment: "left", cornerRadius: 8, appearance: look({ backgroundStyle: "grid", surfaceStyle: "card", choiceStyle: "minimal", shadowStyle: "soft", artworkStyle: "botanical", artworkPlacement: "bottom-left", artworkIntensity: "subtle" }), colors: { question: "#322e28", answer: "#d5553f", button: "#322e28", buttonText: "#fffdf5", background: "#f4ecd8" } },
  { name: "Midnight Glass", fontFamily: "DM Sans", alignment: "center", cornerRadius: 16, appearance: look({ backgroundStyle: "spotlight", surfaceStyle: "glass", choiceStyle: "soft", buttonStyle: "soft", shadowStyle: "dramatic", spacing: "airy" }), colors: { question: "#f4f2ff", answer: "#a99cff", button: "#f4f2ff", buttonText: "#161226", background: "#161226" } },
  { name: "Fresh Air", fontFamily: "DM Sans", alignment: "center", cornerRadius: 14, appearance: look({ backgroundStyle: "gradient", shadowStyle: "soft", spacing: "airy" }), colors: { question: "#123c3a", answer: "#147d74", button: "#123c3a", buttonText: "#f5fffb", background: "#dff7ee" } },
];

export function toThemeDto(t: ThemeRow): ThemeDto {
  return {
    id: t.id,
    workspaceId: t.workspaceId,
    name: t.name,
    fontFamily: t.fontFamily,
    colors: t.colors,
    backgroundImageUrl: t.backgroundImageUrl,
    backgroundBrightness: t.backgroundBrightness,
    alignment: t.alignment,
    fieldSize: t.fieldSize,
    cornerRadius: t.cornerRadius,
    appearance: { ...DEFAULT_THEME_APPEARANCE, ...t.appearance },
  };
}

/** Insert missing built-ins and refresh their visual recipes. */
export async function ensureBuiltinThemes(): Promise<void> {
  const existing = await db
    .select({ name: themes.name })
    .from(themes)
    .where(isNull(themes.workspaceId));
  const have = new Set(existing.map((r) => r.name));
  const missing = BUILTIN_THEMES.filter((t) => !have.has(t.name));
  if (missing.length > 0) {
    await db.insert(themes).values(
      missing.map((t) => ({
        workspaceId: null,
        name: t.name,
        fontFamily: t.fontFamily,
        colors: t.colors,
        alignment: t.alignment,
        cornerRadius: t.cornerRadius,
        appearance: t.appearance,
      })),
    );
  }
  await Promise.all(
    BUILTIN_THEMES.filter((t) => have.has(t.name)).map((t) =>
      db
        .update(themes)
        .set({
          fontFamily: t.fontFamily,
          colors: t.colors,
          alignment: t.alignment,
          cornerRadius: t.cornerRadius,
          appearance: t.appearance,
        })
        .where(and(eq(themes.name, t.name), isNull(themes.workspaceId))),
    ),
  );
}

export async function getDefaultThemeId(): Promise<string> {
  await ensureBuiltinThemes();
  const def = await db.query.themes.findFirst({
    where: and(eq(themes.name, "Conversational"), isNull(themes.workspaceId)),
    columns: { id: true },
  });
  if (!def) throw new Error("Default theme missing after seeding");
  return def.id;
}

export async function getThemeById(id: string): Promise<ThemeRow | undefined> {
  return db.query.themes.findFirst({ where: eq(themes.id, id) });
}

export async function listThemesForWorkspace(workspaceId: string): Promise<ThemeDto[]> {
  await ensureBuiltinThemes();
  const rows = await db
    .select()
    .from(themes)
    .where(or(isNull(themes.workspaceId), eq(themes.workspaceId, workspaceId)));
  return rows.map(toThemeDto);
}

export async function createTheme(
  workspaceId: string,
  input: CreateThemeInput,
): Promise<ThemeDto> {
  const [row] = await db
    .insert(themes)
    .values({ workspaceId, ...input })
    .returning();
  return toThemeDto(row!);
}

export async function updateTheme(
  workspaceId: string,
  themeId: string,
  patch: UpdateThemeInput,
): Promise<ThemeDto> {
  const existing = await getThemeById(themeId);
  assertOwnedTheme(existing, workspaceId);
  const [row] = await db
    .update(themes)
    .set(patch)
    .where(eq(themes.id, themeId))
    .returning();
  return toThemeDto(row!);
}

export async function deleteTheme(workspaceId: string, themeId: string): Promise<void> {
  const existing = await getThemeById(themeId);
  assertOwnedTheme(existing, workspaceId);
  await db.delete(themes).where(eq(themes.id, themeId));
}
