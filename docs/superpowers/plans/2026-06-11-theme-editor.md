# Theme Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a visual theme editor and a workspace-level theme library so users can create, edit, duplicate, and delete reusable form themes (colors, typography, shape, background image), surfaced in Settings → Themes and the builder's Design picker.

**Architecture:** Reuse the existing `themes` table, `toThemeDto`, `themeToCssVars`, and the `theme_background` upload pipeline. Add Zod schemas in `@qub/shared`, three CRUD endpoints on the workspaces router backed by `theme.service`, react-query hooks, a shared `ThemeEditor` modal with live preview, a new Settings tab, and picker entry points. Built-in (null-workspace) themes stay read-only, enforced by a pure ownership guard.

**Tech Stack:** TypeScript, Zod, Drizzle/Postgres, Express 5, React, TanStack Router (file-based), TanStack Query, native HTML controls (no UI library), Vitest (apps/api only).

---

## Conventions for this plan

- **Run a single api test file:** `pnpm --filter @qub/api exec vitest run <path>`
- **Run all api tests:** `pnpm --filter @qub/api test`
- **Typecheck a package:** `pnpm --filter @qub/<pkg> typecheck` (`<pkg>` = `shared` | `api` | `web`)
- Tests exist **only** in `apps/api` and follow the digest pattern: test **pure functions** that do not import `db/client`. DB-touching CRUD is verified by typecheck + the pure guard/schema tests, not integration tests (no DB test harness exists).
- Native HTML controls only — no Radix/shadcn (project rule).

---

## File Structure

**Created**
- `packages/shared/src/schemas/themes.ts` — Zod `createThemeSchema` / `updateThemeSchema`, `themeColorsSchema`, exported input types.
- `apps/api/src/services/theme.guard.ts` — pure `assertOwnedTheme` ownership check (no db import → unit-testable).
- `apps/api/src/services/theme.guard.test.ts` — tests for the guard and the shared schema.
- `apps/api/src/controllers/theme.controller.ts` — create/update/delete handlers.
- `apps/web/src/features/themes/ThemeEditor.tsx` — the editor modal (draft state + live preview).
- `apps/web/src/routes/_app.settings.themes.tsx` — Settings → Themes page.

**Modified**
- `packages/shared/src/constants.ts` — add `FONT_FAMILIES` + `FontFamily`.
- `packages/shared/src/index.ts` — export the new schema module.
- `apps/api/src/services/theme.service.ts` — add `createTheme` / `updateTheme` / `deleteTheme`.
- `apps/api/src/routes/workspaces.routes.ts` — add 3 routes.
- `apps/web/src/features/forms/api.ts` — add 3 client methods.
- `apps/web/src/features/forms/hooks.ts` — add 3 mutation hooks.
- `apps/web/src/features/settings/SettingsShell.tsx` — add "themes" tab.
- `apps/web/src/features/builder/ThemePicker.tsx` — add New/Edit entry points.

---

## Task 1: Shared constants + theme schemas

**Files:**
- Modify: `packages/shared/src/constants.ts`
- Create: `packages/shared/src/schemas/themes.ts`
- Modify: `packages/shared/src/index.ts`

- [ ] **Step 1: Add the font list to constants**

In `packages/shared/src/constants.ts`, append after the `FIELD_SIZES` block (around line 101):

```ts
/** Fonts the renderer can load; powers the theme editor <select> and validation. */
export const FONT_FAMILIES = ["Inter", "Poppins", "IBM Plex Mono"] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];
```

- [ ] **Step 2: Create the theme schemas**

Create `packages/shared/src/schemas/themes.ts`:

```ts
import { z } from "zod";
import { FONT_FAMILIES, THEME_ALIGNMENTS, FIELD_SIZES } from "../constants";

/** 3- or 6-digit hex color, e.g. "#fff" or "#4f46e5". */
const hexColor = z
  .string()
  .regex(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i, "Must be a hex color like #4f46e5");

export const themeColorsSchema = z.object({
  question: hexColor,
  answer: hexColor,
  button: hexColor,
  buttonText: hexColor,
  background: hexColor,
});

export const createThemeSchema = z.object({
  name: z.string().trim().min(1).max(60),
  fontFamily: z.enum(FONT_FAMILIES).default("Inter"),
  colors: themeColorsSchema,
  alignment: z.enum(THEME_ALIGNMENTS).default("center"),
  fieldSize: z.enum(FIELD_SIZES).default("md"),
  cornerRadius: z.number().int().min(0).max(32).default(8),
  backgroundImageUrl: z.string().url().nullable().default(null),
  backgroundBrightness: z.number().int().min(-100).max(100).default(0),
});
export type CreateThemeInput = z.infer<typeof createThemeSchema>;

export const updateThemeSchema = createThemeSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });
export type UpdateThemeInput = z.infer<typeof updateThemeSchema>;
```

- [ ] **Step 3: Export from the barrel**

In `packages/shared/src/index.ts`, add after the `./schemas/forms` line:

```ts
export * from "./schemas/themes";
```

- [ ] **Step 4: Typecheck the shared package**

Run: `pnpm --filter @qub/shared typecheck`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/constants.ts packages/shared/src/schemas/themes.ts packages/shared/src/index.ts
git commit -m "feat(shared): theme editor schemas and font list"
```

---

## Task 2: Backend ownership guard (pure, tested)

**Files:**
- Create: `apps/api/src/services/theme.guard.ts`
- Test: `apps/api/src/services/theme.guard.test.ts`

This isolates the only non-trivial backend logic (built-in/cross-workspace rejection) into a pure function so it is unit-testable without a DB, mirroring `services/digest/schedule.ts`.

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/services/theme.guard.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { createThemeSchema } from "@qub/shared";
import { assertOwnedTheme } from "./theme.guard";

const WS = "11111111-1111-1111-1111-111111111111";
const OTHER_WS = "22222222-2222-2222-2222-222222222222";

function row(workspaceId: string | null) {
  return { id: "t1", workspaceId } as { id: string; workspaceId: string | null };
}

describe("assertOwnedTheme", () => {
  it("passes for a theme owned by the workspace", () => {
    expect(() => assertOwnedTheme(row(WS), WS)).not.toThrow();
  });

  it("rejects a missing theme", () => {
    expect(() => assertOwnedTheme(undefined, WS)).toThrow(/not found/i);
  });

  it("rejects a built-in (null workspace) theme", () => {
    expect(() => assertOwnedTheme(row(null), WS)).toThrow(/not found/i);
  });

  it("rejects another workspace's theme", () => {
    expect(() => assertOwnedTheme(row(OTHER_WS), WS)).toThrow(/not found/i);
  });
});

describe("createThemeSchema", () => {
  const valid = {
    name: "My theme",
    colors: {
      question: "#0b0b0c",
      answer: "#4f46e5",
      button: "#4f46e5",
      buttonText: "#ffffff",
      background: "#ffffff",
    },
  };

  it("accepts a valid payload and applies defaults", () => {
    const parsed = createThemeSchema.parse(valid);
    expect(parsed.fontFamily).toBe("Inter");
    expect(parsed.cornerRadius).toBe(8);
    expect(parsed.backgroundImageUrl).toBeNull();
  });

  it("rejects a bad hex color", () => {
    const bad = { ...valid, colors: { ...valid.colors, button: "blue" } };
    expect(createThemeSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects an out-of-range corner radius", () => {
    expect(createThemeSchema.safeParse({ ...valid, cornerRadius: 99 }).success).toBe(false);
  });

  it("rejects an unknown font", () => {
    expect(createThemeSchema.safeParse({ ...valid, fontFamily: "Comic Sans" }).success).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @qub/api exec vitest run src/services/theme.guard.test.ts`
Expected: FAIL — cannot find module `./theme.guard`.

- [ ] **Step 3: Implement the guard**

Create `apps/api/src/services/theme.guard.ts`:

```ts
import { notFound } from "../http/errors";

/**
 * Ensure a theme row exists and belongs to the given workspace. Built-in
 * gallery themes (`workspaceId === null`) and other workspaces' themes are
 * treated as not found, so they can never be edited or deleted. Pure (no DB)
 * so it can be unit-tested in isolation.
 */
export function assertOwnedTheme(
  row: { workspaceId: string | null } | undefined,
  workspaceId: string,
): asserts row {
  if (!row || row.workspaceId !== workspaceId) {
    throw notFound("Theme not found.");
  }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @qub/api exec vitest run src/services/theme.guard.test.ts`
Expected: PASS (8 tests).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/services/theme.guard.ts apps/api/src/services/theme.guard.test.ts
git commit -m "feat(api): theme ownership guard and schema tests"
```

---

## Task 3: Backend theme CRUD service

**Files:**
- Modify: `apps/api/src/services/theme.service.ts`

- [ ] **Step 1: Add CRUD functions**

In `apps/api/src/services/theme.service.ts`, update the imports and append the new functions. Change the top import line:

```ts
import type { CreateThemeInput, ThemeColors, ThemeDto, UpdateThemeInput } from "@qub/shared";
```

and add next to the other service imports:

```ts
import { assertOwnedTheme } from "./theme.guard";
```

Append at the end of the file:

```ts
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
  return toThemeDto(row);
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
  return toThemeDto(row);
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
```

Note: `eq` and `themes` are already imported at the top of the file; `getThemeById` and `toThemeDto` are already defined above.

- [ ] **Step 2: Typecheck the api package**

Run: `pnpm --filter @qub/api typecheck`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/services/theme.service.ts
git commit -m "feat(api): theme create/update/delete service"
```

---

## Task 4: Backend controller + routes

**Files:**
- Create: `apps/api/src/controllers/theme.controller.ts`
- Modify: `apps/api/src/routes/workspaces.routes.ts`

- [ ] **Step 1: Create the controller**

Create `apps/api/src/controllers/theme.controller.ts`:

```ts
import type { Request, Response } from "express";
import * as themeService from "../services/theme.service";

export async function createTheme(req: Request, res: Response) {
  const theme = await themeService.createTheme(req.workspace!.id, req.body);
  res.status(201).json(theme);
}

export async function updateTheme(req: Request, res: Response) {
  const theme = await themeService.updateTheme(
    req.workspace!.id,
    String(req.params.themeId),
    req.body,
  );
  res.json(theme);
}

export async function deleteTheme(req: Request, res: Response) {
  await themeService.deleteTheme(req.workspace!.id, String(req.params.themeId));
  res.status(204).end();
}
```

- [ ] **Step 2: Register the routes**

In `apps/api/src/routes/workspaces.routes.ts`:

Add to the `@qub/shared` import block:

```ts
  createThemeSchema,
  updateThemeSchema,
```

Add a controller import after the `import * as forms ...` line:

```ts
import * as themes from "../controllers/theme.controller";
```

Replace the single themes route line:

```ts
workspacesRouter.get("/:workspaceId/themes", asyncHandler(forms.listThemes));
```

with:

```ts
workspacesRouter.get("/:workspaceId/themes", asyncHandler(forms.listThemes));
workspacesRouter.post(
  "/:workspaceId/themes",
  validate({ body: createThemeSchema }),
  asyncHandler(themes.createTheme),
);
workspacesRouter.patch(
  "/:workspaceId/themes/:themeId",
  validate({ body: updateThemeSchema }),
  asyncHandler(themes.updateTheme),
);
workspacesRouter.delete("/:workspaceId/themes/:themeId", asyncHandler(themes.deleteTheme));
```

(Any workspace member may manage themes — no `requireRole`, matching form creation.)

- [ ] **Step 3: Typecheck + run all api tests**

Run: `pnpm --filter @qub/api typecheck && pnpm --filter @qub/api test`
Expected: typecheck clean; all tests pass.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/controllers/theme.controller.ts apps/api/src/routes/workspaces.routes.ts
git commit -m "feat(api): theme CRUD routes"
```

---

## Task 5: Frontend API client + hooks

**Files:**
- Modify: `apps/web/src/features/forms/api.ts`
- Modify: `apps/web/src/features/forms/hooks.ts`

- [ ] **Step 1: Add API client methods**

In `apps/web/src/features/forms/api.ts`, add `CreateThemeInput` and `UpdateThemeInput` to the `@qub/shared` type import, then add these methods to the `formsApi` object after the existing `themes:` method:

```ts
  createTheme: (workspaceId: string, input: CreateThemeInput) =>
    api.post<ThemeDto>(`/workspaces/${workspaceId}/themes`, input),
  updateTheme: (workspaceId: string, themeId: string, patch: UpdateThemeInput) =>
    api.patch<ThemeDto>(`/workspaces/${workspaceId}/themes/${themeId}`, patch),
  deleteTheme: (workspaceId: string, themeId: string) =>
    api.delete<void>(`/workspaces/${workspaceId}/themes/${themeId}`),
```

- [ ] **Step 2: Add the mutation hooks**

In `apps/web/src/features/forms/hooks.ts`, add `CreateThemeInput` and `UpdateThemeInput` to the `@qub/shared` type import (these are the only new names referenced here). Add this section after the `useThemes` query (after line ~39):

```ts
/* --------------------------- Theme mutations --------------------------- */

export function useCreateTheme(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateThemeInput) => formsApi.createTheme(workspaceId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.themes(workspaceId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateTheme(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ themeId, patch }: { themeId: string; patch: UpdateThemeInput }) =>
      formsApi.updateTheme(workspaceId, themeId, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.themes(workspaceId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteTheme(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (themeId: string) => formsApi.deleteTheme(workspaceId, themeId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.themes(workspaceId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}
```

(The mutations resolve to `ThemeDto` inferred from `formsApi.createTheme` / `updateTheme`, so callers can read the saved theme via `mutateAsync` — no explicit `ThemeDto` import is needed in this file.)

- [ ] **Step 3: Typecheck the web package**

Run: `pnpm --filter @qub/web typecheck`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/features/forms/api.ts apps/web/src/features/forms/hooks.ts
git commit -m "feat(web): theme CRUD api client and hooks"
```

---

## Task 6: ThemeEditor component

**Files:**
- Create: `apps/web/src/features/themes/ThemeEditor.tsx`

The editor is a `Modal` with controlled draft state and a live preview that reuses `themeToCssVars`. Create mode (no `theme` prop) seeds a sensible default; edit mode seeds from the passed theme. On save it calls the create or update hook and reports the saved theme via `onSaved`.

- [ ] **Step 1: Create the component**

Create `apps/web/src/features/themes/ThemeEditor.tsx`:

```tsx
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
```

- [ ] **Step 2: Typecheck the web package**

Run: `pnpm --filter @qub/web typecheck`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/features/themes/ThemeEditor.tsx
git commit -m "feat(web): theme editor modal with live preview"
```

---

## Task 7: Settings → Themes tab

**Files:**
- Modify: `apps/web/src/features/settings/SettingsShell.tsx`
- Create: `apps/web/src/routes/_app.settings.themes.tsx`

- [ ] **Step 1: Add the tab to SettingsShell**

In `apps/web/src/features/settings/SettingsShell.tsx`:

Change the `Tab` type:

```ts
type Tab = "account" | "workspace" | "themes" | "api";
```

Add a nav link between Workspace and API & keys:

```tsx
          <NavLink to="/settings/themes" active={active === "themes"}>
            Themes
          </NavLink>
```

Widen the `NavLink` `to` prop union:

```ts
  to: "/settings/account" | "/settings/workspace" | "/settings/themes" | "/settings/api";
```

- [ ] **Step 2: Create the Themes settings page**

Create `apps/web/src/routes/_app.settings.themes.tsx`:

```tsx
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2, Copy } from "lucide-react";
import type { ThemeDto } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { SettingsShell, SettingsSection } from "@/features/settings/SettingsShell";
import { useThemes, useDeleteTheme } from "@/features/forms/hooks";
import { ThemeEditor } from "@/features/themes/ThemeEditor";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export const Route = createFileRoute("/_app/settings/themes")({
  component: ThemesSettings,
});

/** Editor intent: edit an existing theme, or create one (optionally seeded). */
type EditorState =
  | { mode: "create" }
  | { mode: "edit"; theme: ThemeDto }
  | { mode: "duplicate"; from: ThemeDto };

function ThemesSettings() {
  const { session } = useAuth();
  const [wsId, setWsId] = React.useState(session?.workspaces[0]?.id ?? "");
  const { data: themes, isLoading } = useThemes(wsId);
  const deleteTheme = useDeleteTheme(wsId);

  const [editor, setEditor] = React.useState<EditorState | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<ThemeDto | null>(null);

  if (!session) return null;

  const workspaceThemes = (themes ?? []).filter((t) => t.workspaceId);
  const builtinThemes = (themes ?? []).filter((t) => !t.workspaceId);

  return (
    <SettingsShell session={session} active="themes">
      {session.workspaces.length > 1 ? (
        <select
          aria-label="Workspace"
          value={wsId}
          onChange={(e) => setWsId(e.target.value)}
          className="h-9 rounded-lg border border-line bg-surface px-2 text-sm font-medium"
        >
          {session.workspaces.map((w) => (
            <option key={w.id} value={w.id}>{w.name}</option>
          ))}
        </select>
      ) : null}

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8" />
        </div>
      ) : (
        <>
          <SettingsSection
            title="Your themes"
            description="Custom themes available to every form in this workspace."
          >
            <div className="mb-4">
              <Button size="sm" onClick={() => setEditor({ mode: "create" })}>
                <Plus className="h-4 w-4" /> New theme
              </Button>
            </div>
            {workspaceThemes.length === 0 ? (
              <p className="text-sm text-muted">No custom themes yet.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {workspaceThemes.map((t) => (
                  <ThemeTile key={t.id} theme={t}>
                    <TileButton label="Edit" onClick={() => setEditor({ mode: "edit", theme: t })}>
                      <Pencil className="h-3.5 w-3.5" />
                    </TileButton>
                    <TileButton
                      label="Duplicate"
                      onClick={() => setEditor({ mode: "duplicate", from: { ...t, name: `${t.name} copy` } })}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </TileButton>
                    <TileButton label="Delete" onClick={() => setPendingDelete(t)}>
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </TileButton>
                  </ThemeTile>
                ))}
              </div>
            )}
          </SettingsSection>

          <SettingsSection title="Gallery" description="Built-in themes. Duplicate one to customize it.">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {builtinThemes.map((t) => (
                <ThemeTile key={t.id} theme={t}>
                  <TileButton
                    label="Duplicate"
                    onClick={() => setEditor({ mode: "duplicate", from: { ...t, name: `${t.name} copy` } })}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </TileButton>
                </ThemeTile>
              ))}
            </div>
          </SettingsSection>
        </>
      )}

      {wsId ? (
        <ThemeEditor
          open={!!editor}
          onClose={() => setEditor(null)}
          workspaceId={wsId}
          theme={editor?.mode === "edit" ? editor.theme : undefined}
          seedFrom={editor?.mode === "duplicate" ? editor.from : undefined}
        />
      ) : null}

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete theme?"
        description="Forms using this theme will revert to the default theme. This can't be undone."
        confirmLabel="Delete"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) deleteTheme.mutate(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </SettingsShell>
  );
}

function ThemeTile({ theme, children }: { theme: ThemeDto; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <div
        className="flex h-20 flex-col items-start justify-center gap-1.5 p-3"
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
      <div className="flex items-center gap-1 border-t border-line bg-surface px-2 py-1.5">
        {children}
      </div>
    </div>
  );
}

function TileButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded p-1.5 text-muted hover:bg-canvas hover:text-ink"
    >
      {children}
    </button>
  );
}
```

Note: TanStack Router file-based routing regenerates `routeTree.gen.ts` automatically when the dev server (or `pnpm --filter @qub/web dev`) runs; the new route is picked up from the filename.

- [ ] **Step 3: Typecheck + start the web dev server to regenerate routes**

Run: `pnpm --filter @qub/web typecheck`
Expected: no errors. Then start the dev server once so the route tree regenerates: `pnpm --filter @qub/web dev` (Ctrl-C after it boots), or trust the running dev server.

- [ ] **Step 4: Manual verification**

Open `/settings/themes`. Expected: workspace themes grid (empty initially) with a "New theme" button, and a Gallery of built-ins each with Duplicate. Create a theme → it appears under "Your themes". Edit changes the swatch. Delete prompts the confirm dialog.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/features/settings/SettingsShell.tsx apps/web/src/routes/_app.settings.themes.tsx
git commit -m "feat(web): settings themes tab with editor and library"
```

---

## Task 8: Builder ThemePicker entry points

**Files:**
- Modify: `apps/web/src/features/builder/ThemePicker.tsx`

Add a "New theme" tile and an Edit affordance on workspace-owned swatches. Saving applies the theme to the current form via the existing `onPick`.

- [ ] **Step 1: Update ThemePicker**

Replace the entire contents of `apps/web/src/features/builder/ThemePicker.tsx` with:

```tsx
import * as React from "react";
import { Check, Pencil, Plus } from "lucide-react";
import type { ThemeDto } from "@qub/shared";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { useThemes } from "@/features/forms/hooks";
import { ThemeEditor } from "@/features/themes/ThemeEditor";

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
```

- [ ] **Step 2: Typecheck the web package**

Run: `pnpm --filter @qub/web typecheck`
Expected: no errors.

- [ ] **Step 3: Manual verification**

In the builder, open Design. Expected: a "New theme" tile plus all themes; workspace themes show an Edit pencil. Creating/saving a theme auto-applies it to the open form (the preview restyles). Built-in swatches have no pencil.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/features/builder/ThemePicker.tsx
git commit -m "feat(web): theme creation/editing from builder picker"
```

---

## Final verification

- [ ] **Run the full api test suite + all typechecks**

```bash
pnpm --filter @qub/api test
pnpm --filter @qub/shared typecheck
pnpm --filter @qub/api typecheck
pnpm --filter @qub/web typecheck
```

Expected: all green.

- [ ] **End-to-end smoke (manual):** create a theme in Settings → Themes, apply it to a form via the builder Design picker, confirm the public renderer reflects it, then delete the theme and confirm the form falls back to the default theme without error.
