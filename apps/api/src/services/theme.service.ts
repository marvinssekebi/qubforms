import { and, eq, isNull, or } from "drizzle-orm";
import type { CreateThemeInput, ThemeColors, ThemeDto, UpdateThemeInput } from "@qub/shared";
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
}

/** Built-in gallery themes mirroring Typeform's defaults (spec §3, ~12). */
export const BUILTIN_THEMES: BuiltinTheme[] = [
  { name: "Default", fontFamily: "Inter", alignment: "center", cornerRadius: 10, colors: { question: "#0b0b0c", answer: "#4f46e5", button: "#4f46e5", buttonText: "#ffffff", background: "#ffffff" } },
  { name: "Midnight", fontFamily: "Inter", alignment: "center", cornerRadius: 12, colors: { question: "#f8fafc", answer: "#818cf8", button: "#6366f1", buttonText: "#ffffff", background: "#0b1020" } },
  { name: "Sunset", fontFamily: "Poppins", alignment: "center", cornerRadius: 16, colors: { question: "#1f1133", answer: "#db2777", button: "#f97316", buttonText: "#ffffff", background: "#fff7ed" } },
  { name: "Forest", fontFamily: "Inter", alignment: "left", cornerRadius: 8, colors: { question: "#052e16", answer: "#15803d", button: "#16a34a", buttonText: "#ffffff", background: "#f0fdf4" } },
  { name: "Ocean", fontFamily: "Inter", alignment: "center", cornerRadius: 12, colors: { question: "#082f49", answer: "#0284c7", button: "#0ea5e9", buttonText: "#ffffff", background: "#f0f9ff" } },
  { name: "Mono", fontFamily: "IBM Plex Mono", alignment: "left", cornerRadius: 4, colors: { question: "#111111", answer: "#111111", button: "#111111", buttonText: "#ffffff", background: "#fafafa" } },
  { name: "Rose", fontFamily: "Poppins", alignment: "center", cornerRadius: 18, colors: { question: "#4c0519", answer: "#e11d48", button: "#f43f5e", buttonText: "#ffffff", background: "#fff1f2" } },
  { name: "Amber", fontFamily: "Inter", alignment: "center", cornerRadius: 10, colors: { question: "#451a03", answer: "#b45309", button: "#d97706", buttonText: "#ffffff", background: "#fffbeb" } },
  { name: "Slate", fontFamily: "Inter", alignment: "left", cornerRadius: 8, colors: { question: "#0f172a", answer: "#475569", button: "#334155", buttonText: "#ffffff", background: "#f8fafc" } },
  { name: "Violet", fontFamily: "Poppins", alignment: "center", cornerRadius: 14, colors: { question: "#2e1065", answer: "#7c3aed", button: "#8b5cf6", buttonText: "#ffffff", background: "#f5f3ff" } },
  { name: "Mint", fontFamily: "Inter", alignment: "center", cornerRadius: 12, colors: { question: "#042f2e", answer: "#0d9488", button: "#14b8a6", buttonText: "#ffffff", background: "#f0fdfa" } },
  { name: "Coal", fontFamily: "Inter", alignment: "center", cornerRadius: 12, colors: { question: "#f4f4f5", answer: "#a1a1aa", button: "#e4e4e7", buttonText: "#18181b", background: "#18181b" } },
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
  };
}

/** Insert any missing built-in themes (idempotent by name + null workspace). */
export async function ensureBuiltinThemes(): Promise<void> {
  const existing = await db
    .select({ name: themes.name })
    .from(themes)
    .where(isNull(themes.workspaceId));
  const have = new Set(existing.map((r) => r.name));
  const missing = BUILTIN_THEMES.filter((t) => !have.has(t.name));
  if (missing.length === 0) return;
  await db.insert(themes).values(
    missing.map((t) => ({
      workspaceId: null,
      name: t.name,
      fontFamily: t.fontFamily,
      colors: t.colors,
      alignment: t.alignment,
      cornerRadius: t.cornerRadius,
    })),
  );
}

/** Id of the built-in "Default" theme, creating built-ins on first use. */
export async function getDefaultThemeId(): Promise<string> {
  await ensureBuiltinThemes();
  const def = await db.query.themes.findFirst({
    where: and(eq(themes.name, "Default"), isNull(themes.workspaceId)),
    columns: { id: true },
  });
  if (!def) throw new Error("Default theme missing after seeding");
  return def.id;
}

export async function getThemeById(id: string): Promise<ThemeRow | undefined> {
  return db.query.themes.findFirst({ where: eq(themes.id, id) });
}

/** Gallery + workspace themes available to a form's workspace. */
export async function listThemesForWorkspace(workspaceId: string): Promise<ThemeDto[]> {
  await ensureBuiltinThemes();
  const rows = await db
    .select()
    .from(themes)
    .where(or(isNull(themes.workspaceId), eq(themes.workspaceId, workspaceId)));
  return rows.map(toThemeDto);
}

/** Create a workspace-scoped theme. */
export async function createTheme(
  workspaceId: string,
  input: CreateThemeInput,
): Promise<ThemeDto> {
  const [row] = await db
    .insert(themes)
    .values({
      workspaceId,
      name: input.name,
      fontFamily: input.fontFamily,
      colors: input.colors,
      backgroundImageUrl: input.backgroundImageUrl,
      backgroundBrightness: input.backgroundBrightness,
      alignment: input.alignment,
      fieldSize: input.fieldSize,
      cornerRadius: input.cornerRadius,
    })
    .returning();
  return toThemeDto(row!);
}

/** Update a workspace-scoped theme (built-ins/other workspaces rejected). */
export async function updateTheme(
  workspaceId: string,
  themeId: string,
  patch: UpdateThemeInput,
): Promise<ThemeDto> {
  const existing = await getThemeById(themeId);
  assertOwnedTheme(existing, workspaceId);
  const [row] = await db
    .update(themes)
    .set({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.fontFamily !== undefined ? { fontFamily: patch.fontFamily } : {}),
      ...(patch.colors !== undefined ? { colors: patch.colors } : {}),
      ...(patch.backgroundImageUrl !== undefined
        ? { backgroundImageUrl: patch.backgroundImageUrl }
        : {}),
      ...(patch.backgroundBrightness !== undefined
        ? { backgroundBrightness: patch.backgroundBrightness }
        : {}),
      ...(patch.alignment !== undefined ? { alignment: patch.alignment } : {}),
      ...(patch.fieldSize !== undefined ? { fieldSize: patch.fieldSize } : {}),
      ...(patch.cornerRadius !== undefined ? { cornerRadius: patch.cornerRadius } : {}),
    })
    .where(eq(themes.id, themeId))
    .returning();
  return toThemeDto(row!);
}

/**
 * Delete a workspace-scoped theme. Forms referencing it fall back to null via
 * the `onDelete: "set null"` FK and resolve to the default theme at render time.
 */
export async function deleteTheme(workspaceId: string, themeId: string): Promise<void> {
  const existing = await getThemeById(themeId);
  assertOwnedTheme(existing, workspaceId);
  await db.delete(themes).where(eq(themes.id, themeId));
}
