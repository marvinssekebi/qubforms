# Theme Editor + Workspace Theme Library — Design

**Date:** 2026-06-11
**Status:** Approved (pending spec review)

## Summary

QubForms already has a complete theming *data* layer (the `themes` table, the
`themeToCssVars` renderer mapping, and a built-in gallery) and a theme *picker*
that lets users select a theme. It has **no way to author or customize themes**.

This work adds a **theme editor** and turns the workspace into a small **theme
library**: users can create, edit, duplicate, and delete reusable
workspace-scoped themes. Built-in gallery themes remain read-only. The primary
home is a new **Settings → Themes** tab; the builder's Design picker also gains
a "New / Edit theme" entry point.

## Decisions (from brainstorming)

- **Edit model:** Manage themes separately — a workspace-level library of
  reusable themes. Forms continue to *pick* a theme by `themeId`; editing a
  theme is independent of any single form.
- **Editor scope:** Full surface — the 5 theme colors, font family, alignment,
  field size, corner radius, **and** background image upload + brightness.
- **Builder hook:** The builder `ThemePicker` gets "New theme" / "Edit theme"
  affordances that open the editor without leaving the builder.
- **Editor UI:** A modal (matches the existing `Modal` / `ThemePicker` pattern).
- **Code location:** A new `apps/web/src/features/themes/` folder, since the
  editor is shared between Settings and the builder.

## Non-goals (YAGNI)

- No theme sharing across workspaces or to a public gallery.
- No per-form theme forks/overrides — a form uses exactly one library theme.
- No font *uploads*; font choices come from a fixed `FONT_FAMILIES` list.
- No versioning/history of theme edits.

## Architecture

```
Settings → Themes page ─┐
                        ├─► ThemeEditor (modal, draft state + live preview)
Builder ThemePicker ────┘            │
                                     ▼
                    useCreateTheme / useUpdateTheme / useDeleteTheme
                                     │  (react-query, invalidates qk.themes)
                                     ▼
                    formsApi.createTheme / updateTheme / deleteTheme
                                     │  (HTTP)
                                     ▼
          POST/PATCH/DELETE /workspaces/:workspaceId/themes[/:themeId]
                                     │
                                     ▼
        theme.service: createTheme / updateTheme / deleteTheme
            (guards: target must be workspace-owned, never a built-in)
                                     │
                                     ▼
                        themes table (Drizzle/Postgres)
```

Existing pieces reused unchanged: `themes` table schema, `toThemeDto`,
`listThemesForWorkspace`, `themeToCssVars`, `ALIGN_CLASS`, the `QuestionView`
renderer (for live preview), and the `uploadFile(file, { kind:
"theme_background", authed: true })` client helper.

## Components

### 1. Shared (`packages/shared`)

- **`constants.ts`** — add `FONT_FAMILIES` readonly tuple (the fonts the
  renderer can load), e.g. `["Inter", "Poppins", "IBM Plex Mono", "Lora",
  "Roboto Mono"]`, with a `FontFamily` union type. The editor `<select>` and the
  Zod schema both consume this so they can't drift.
- **`schemas/themes.ts`** (new) — Zod schemas:
  - `themeColorsSchema`: 5 fields (`question`, `answer`, `button`, `buttonText`,
    `background`), each a hex-color string (`/^#([0-9a-f]{3}|[0-9a-f]{6})$/i`).
  - `createThemeSchema`: `name` (1–60), `fontFamily` (`z.enum(FONT_FAMILIES)`),
    `colors` (`themeColorsSchema`), `alignment` (`z.enum(THEME_ALIGNMENTS)`),
    `fieldSize` (`z.enum(FIELD_SIZES)`), `cornerRadius` (int 0–32),
    `backgroundImageUrl` (`z.string().url().nullable().default(null)`),
    `backgroundBrightness` (int −100..100, default 0). Sensible defaults so the
    editor can start from a blank-but-valid draft.
  - `updateThemeSchema = createThemeSchema.partial().refine(non-empty)`.
  - Export `CreateThemeInput`, `UpdateThemeInput`. Re-export from the package
    barrel.

### 2. Backend (`apps/api`)

- **`services/theme.service.ts`** — add:
  - `createTheme(workspaceId, input): Promise<ThemeDto>` — insert with the given
    `workspaceId`, return `toThemeDto`.
  - `updateTheme(workspaceId, themeId, patch): Promise<ThemeDto>` — load row;
    if missing or `row.workspaceId !== workspaceId` (covers built-ins, whose
    `workspaceId` is null, and other workspaces' themes) → throw `notFound`.
    Apply patch, return `toThemeDto`.
  - `deleteTheme(workspaceId, themeId): Promise<void>` — same ownership guard,
    then delete. Forms referencing it fall back to null via the existing
    `onDelete: "set null"` FK (and resolve to the default theme at serialize
    time).
- **`controllers/theme.controller.ts`** (new) — `createTheme`, `updateTheme`,
  `deleteTheme` handlers reading `req.workspace!.id` and `req.params.themeId`.
  (The existing `listThemes` handler may move here from `forms.controller.ts`
  for cohesion, or stay — implementer's call; keep the route path identical.)
- **`routes/workspaces.routes.ts`** — add under the existing themes route:
  - `POST   /:workspaceId/themes`            `validate({ body: createThemeSchema })`
  - `PATCH  /:workspaceId/themes/:themeId`   `validate({ body: updateThemeSchema })`
  - `DELETE /:workspaceId/themes/:themeId`
  - Authorization: any workspace member (no `requireRole`), matching form
    creation. `requireWorkspace` already applied at the router level.

### 3. Frontend data layer (`apps/web/src/features/forms`)

- **`api.ts`** — add to `formsApi`:
  - `createTheme(workspaceId, input: CreateThemeInput) → ThemeDto`
  - `updateTheme(workspaceId, themeId, patch: UpdateThemeInput) → ThemeDto`
  - `deleteTheme(workspaceId, themeId) → void`
- **`hooks.ts`** — `useCreateTheme`, `useUpdateTheme`, `useDeleteTheme`
  (workspace-scoped). Each invalidates `qk.themes(workspaceId)` and toasts on
  error, matching the existing mutation style. `useUpdateTheme`/`useCreateTheme`
  return the saved `ThemeDto` so callers can auto-select it.

### 4. The editor — `apps/web/src/features/themes/`

- **`ThemeEditor.tsx`** — a `Modal` holding controlled draft state of type
  `CreateThemeInput`. Props: `{ open, onClose, workspaceId, theme?: ThemeDto,
  onSaved?: (theme: ThemeDto) => void }`. `theme` present ⇒ edit mode (PATCH),
  absent ⇒ create mode (POST, seeded from a default draft).
  - **Layout:** two columns — controls (left) and a **live preview** (right)
    that wraps a sample `QuestionView` + screen in a `div` styled by
    `themeToCssVars(draft)`, so edits render instantly.
  - **Controls (native HTML only — [[no-radix-shadcn]]):**
    - Name: `<input type="text">`.
    - 5 colors: `<input type="color">` each (with hex text echo).
    - Font: `<select>` over `FONT_FAMILIES`.
    - Alignment & field size: segmented `<button>` groups.
    - Corner radius (0–32) & background brightness (−100..100):
      `<input type="range">`.
    - Background image: upload button → `uploadFile(file, { kind:
      "theme_background", authed: true })`, sets `backgroundImageUrl`; a Remove
      button clears it. Brightness control is disabled when no image is set.
  - Save → create or update mutation; on success call `onSaved` and close.
    Cancel → close, discard draft.
- **`ThemeCard.tsx`** (optional extraction) — a reusable swatch/preview tile with
  optional action buttons, shared by the Settings grid and the picker.

### 5. Wiring — "where appropriate"

- **Settings → Themes** — new route `apps/web/src/routes/_app.settings.themes.tsx`
  and a `"themes"` tab in `SettingsShell` (`Tab` union + nav link + `NavLink`
  `to` union). Page content:
  - "New theme" button → opens `ThemeEditor` in create mode.
  - **Your themes:** grid of workspace themes; each tile has Edit, Duplicate,
    Delete. Delete opens a `ConfirmDialog` noting that forms using it revert to
    the default theme.
  - **Gallery (built-in):** read-only tiles; each offers Duplicate, which opens
    the editor in create mode seeded from that theme's values.
- **Builder `ThemePicker`** (`features/builder/ThemePicker.tsx`) — add:
  - A "＋ New theme" tile that opens `ThemeEditor` (create mode).
  - An Edit pencil on workspace-owned swatches (not built-ins) that opens the
    editor for that theme.
  - On `onSaved`, auto-select the saved theme for the current form
    (`onPick(theme.id)`), so authoring + applying is one flow.

## Data flow

1. User edits draft in `ThemeEditor` → live preview re-renders from
   `themeToCssVars(draft)`.
2. Save → `useCreateTheme`/`useUpdateTheme` → `formsApi` → API route → service →
   DB → returns `ThemeDto`.
3. Hook invalidates `qk.themes(workspaceId)`; Settings grid and builder picker
   refetch. `onSaved` optionally applies the theme to the open form via the
   existing `updateForm({ themeId })` path.

## Error & edge handling

- **Built-ins immutable:** service ownership guard rejects edit/delete of
  null-workspace themes; the UI never renders Edit/Delete on built-in tiles.
- **Delete in use:** allowed; dependent forms revert to default via the FK.
  Confirm dialog communicates this before deleting.
- **Invalid colors / out-of-range values:** Zod validates server-side; the
  native color/range inputs constrain client-side.
- **Upload failure:** `uploadFile` rejection surfaces a toast; draft keeps its
  prior `backgroundImageUrl`.
- **Cross-workspace access:** guard compares `row.workspaceId` to the
  request's workspace; mismatches 404.

## Testing

- **Backend (vitest):** `theme.service` — create returns workspace-scoped row;
  update/delete reject built-ins and other workspaces' themes (404); delete of
  an in-use theme leaves the form with a null `themeId` that still resolves to
  the default theme.
- **Schema:** `createThemeSchema` rejects bad hex, out-of-range radius/
  brightness, and unknown font; accepts a valid payload.
- **Frontend (where harness exists):** `ThemeEditor` create vs edit mode seeds
  the draft correctly; live preview reflects a color change; built-in tiles
  expose only Duplicate.

## Files touched / created

**Created**
- `packages/shared/src/schemas/themes.ts`
- `apps/api/src/controllers/theme.controller.ts`
- `apps/web/src/features/themes/ThemeEditor.tsx`
- `apps/web/src/features/themes/ThemeCard.tsx` (optional)
- `apps/web/src/routes/_app.settings.themes.tsx`
- `apps/api/src/services/theme.service.test.ts` (beside source, matching
  `services/digest/schedule.test.ts`)

**Modified**
- `packages/shared/src/constants.ts` (+ `FONT_FAMILIES`)
- `packages/shared/src/index.ts` barrel (export new schema/types)
- `apps/api/src/services/theme.service.ts` (+ create/update/delete)
- `apps/api/src/routes/workspaces.routes.ts` (+ 3 routes)
- `apps/web/src/features/forms/api.ts` (+ 3 methods)
- `apps/web/src/features/forms/hooks.ts` (+ 3 hooks)
- `apps/web/src/features/settings/SettingsShell.tsx` (+ Themes tab)
- `apps/web/src/features/builder/ThemePicker.tsx` (+ New/Edit entry points)
