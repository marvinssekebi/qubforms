# UI Modernization — "Soft & Warm" — Design Spec

**Date:** 2026-06-16
**Status:** Approved (design); pending implementation plan
**Scope owner:** QubForms web app chrome + default form themes

## Goal

Modernize the Qub-Forms creator-facing UI by evolving the existing brand into a
"Soft & Warm" direction: warm paper canvas, rounded lightly-shadowed surfaces, a
refined violet accent, and a new display typeface used sparingly for headings.
This is a **visual refresh of design tokens and shared components plus targeted
layout polish** on the highest-impact screens — not a structural redesign.

## Decisions (locked during brainstorming)

| Decision | Choice |
| --- | --- |
| Surfaces in scope | App chrome **+** default/built-in form themes |
| Visual direction | "Soft & Warm" — an evolution of the current brand |
| Ambition | Token + component refresh **plus** layout polish on key screens |
| Dark mode | Light-mode only (modernized) |
| Display typeface | **Bricolage Grotesque** (display) + **DM Sans** (body) |
| Component library | Native HTML only — **no Radix/shadcn** (standing constraint) |

## Out of scope (explicit)

- Dark mode (no `.dark` variant, no toggle).
- The public renderer's **theming engine** and the `--q-*` variable system
  (`apps/web/src/renderer/theme.ts`, `styles.css` `[data-*]` theme rules). We
  refresh the *default presets*, not the engine.
- Information architecture / navigation changes; no new routes or features.
- API, shared package, and database — this is a web-only visual change.

## Design system

### Tokens (`apps/web/src/styles.css` `@theme`)

Expand the current token set (which today has only brand + a few neutrals) into a
fuller semantic system. Target palette (exact values tunable during build):

- **Neutrals / surfaces:** `--color-canvas: #faf8f4` (warm paper), `--color-surface: #ffffff`, `--color-line: #ece8e1`, `--color-ink: #2b2620`, `--color-muted: #8a8278`.
- **Brand:** keep a violet ramp centered near `--color-brand: #6d5ce0`, plus `--color-brand-soft: #efeafd` for tinted fills/pills, retaining `-50…-700` steps.
- **Semantic (new):** `--color-success: #3f9b62`, `--color-warning: #c98a2b`, `--color-danger: #d2553f`, each with a soft tint companion for backgrounds (e.g. status pills).
- **Typography:** add `--font-display: "Bricolage Grotesque", …`; keep `--font-sans: "DM Sans", …`. Load both via the existing Google Fonts `@import`.
- **Type scale (new):** a documented ramp — display (~30/26), heading (~21), body (14), caption (12) — applied via utilities/classes rather than ad-hoc sizes.
- **Shadows (new):** a soft, warm-tinted layered shadow scale (e.g. `--shadow-sm`, `--shadow-card`, `--shadow-pop`) instead of one-off box-shadows.
- **Radius:** keep existing radius tokens (`--radius-*`, `--radius-card: 14px`).

### Components (`apps/web/src/components/ui/` + recurring patterns)

- **Button** (`button.tsx`): pill geometry (`rounded-full`), variants `primary`
  (filled violet, soft shadow), `secondary` (white, hairline border), `ghost`
  (violet text). Preserve the existing CVA variant API/props so call sites don't
  break; change styling only.
- **Input** (`input.tsx`): warm field background (`--color-canvas`), hairline
  border, larger radius (~11px), violet focus ring via `:focus-visible`.
- **Recurring patterns** restyled consistently wherever they appear: cards
  (white surface, hairline border, `--shadow-card`), sidebar nav items
  (active = white pill with shadow on the warm sidebar), status badges/pills
  (brand-soft / success-soft / muted tints), section headers.
- **Headings** adopt `--font-display` via a small utility/class, used sparingly:
  page titles, hero, empty-state titles. Body and all UI text stay DM Sans.

## Layout polish — high-impact screens

Token/component changes cascade everywhere automatically. On these four areas we
additionally improve spacing, hierarchy, and empty/loading states (no structural
/ IA rework):

1. **Workspace dashboard** (`routes/_app.workspaces.$wsSlug.index.tsx`): header
   block, search + sort row, the form card grid, and the empty state.
2. **Builder chrome** (`features/builder/` — `BuilderTopBar.tsx`, `CenterPreview.tsx`,
   the three-pane shell and panels): top bar, panel framing, spacing rhythm.
3. **Auth pages** (`routes/login.tsx`, `signup.tsx`, and siblings): centered
   card, refreshed inputs/buttons, display-font headline.
4. **Marketing** (`components/app/MarketingHeader.tsx` + landing `index.tsx`):
   header and hero using the display font and warm palette.

## Default themes refresh

Update the shipped form **presets** in `apps/web/src/features/themes/presets.ts`
so the out-of-the-box themes feel current, staying within the existing theme
schema (`packages/shared/src/schemas/themes.ts`) and `--q-*` engine. No engine,
schema, or renderer-internals changes — preset values only.

## Implementation approach

- **Token-first.** Land the `@theme` token changes and font loading first so the
  rest of the app shifts onto the new language with minimal per-file churn.
- **Then components**, then **screen-by-screen layout polish**, then **presets**.
- Keep each step small and self-contained; prefer editing tokens/shared
  components over per-page overrides so the system stays consistent.

## Verification

- **Build/typecheck:** `pnpm --filter @qub/web typecheck` stays green (visual-only
  change, but TanStack route-tree gen + tsc must pass).
- **Manual visual pass** via the already-running dev stack (web `:5173`,
  API `:4000`): the Playwright `playwright-cli` login → dashboard → builder flow
  used earlier, plus auth and marketing pages, checked against the approved
  mockups.
- **A11y sanity:** preserve `:focus-visible` rings and `prefers-reduced-motion`
  handling already in `styles.css`; check text contrast on the warm canvas.

## Risks / notes

- The working tree is currently on `feature/theme-editor-enhancements` with
  unrelated in-progress changes; UI-modernization work and commits should stay
  scoped to the files listed here and not sweep up that other work.
- Preserving component prop/variant APIs is what keeps this low-risk — call sites
  across `features/` and `routes/` should not need edits.
