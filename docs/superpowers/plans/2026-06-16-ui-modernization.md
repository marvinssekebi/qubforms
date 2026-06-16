# UI Modernization ("Soft & Warm") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Modernize the Qub-Forms creator app into a "Soft & Warm" visual language (warm canvas, violet accent, Bricolage Grotesque display + DM Sans body, rounded lightly-shadowed surfaces) via a token + component refresh plus layout polish on the four high-impact screens, and refresh the default form-theme presets.

**Architecture:** Token-first. Tasks 1–3 land design tokens, fonts, and the two shared primitives (`button`, `input`) so the new language cascades across the app with minimal per-file churn. Tasks 4–8 are targeted layout polish (chrome, dashboard, builder, auth, marketing). Task 9 refreshes the shipped theme presets. No engine, schema, API, IA, or dark-mode work.

**Tech Stack:** React 19, Tailwind v4 (`@theme` tokens in `apps/web/src/styles.css`), class-variance-authority, TanStack Router, Google Fonts. Native HTML controls only — **no Radix/shadcn**.

**Spec:** `docs/superpowers/specs/2026-06-16-ui-modernization-design.md`

---

## Verification model (read first)

`apps/web` has **no unit-test runner**, and these changes are visual. Every task is verified the same way instead of with unit tests:

1. **Typecheck:** `pnpm --filter @qub/web typecheck` → expect no errors. (Runs `tsr generate` + `tsc --noEmit`.)
2. **Visual check:** the dev stack is already running (web `:5173`, API `:4000`). Drive `playwright-cli` to the relevant screen, screenshot, and compare against the approved mockups in `.superpowers/brainstorm/1270-1781584408/content/`.
3. **Commit.**

**Reusable login helper** (used in several tasks — the app login is a SPA redirect):

```bash
npx --no-install playwright-cli open http://localhost:5173/login
npx --no-install playwright-cli fill "#email" "admin1@qubforms.test"
npx --no-install playwright-cli fill "#password" "QubForms123"
npx --no-install playwright-cli click "getByRole('button', { name: 'Log in' })"
# login redirects client-side; wait for URL to leave /login before asserting
npx --no-install playwright-cli eval "new Promise(r=>{const t=setInterval(()=>{if(!location.pathname.endsWith('/login')){clearInterval(t);r(location.pathname)}},150)})"
```

Pre-login `GET /api/me` and `/api/auth/refresh` 401s in the console are **expected noise** (in-memory access token), not failures.

---

## Task 1: Design tokens + fonts

**Files:**
- Modify: `apps/web/src/styles.css:1-33` (the `@import` line + `@theme` block)

- [ ] **Step 1: Update font imports**

Replace line 1 of `apps/web/src/styles.css` (the DM Sans-only `@import`) with both faces:

```css
@import url("https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700;12..96,800&family=DM+Sans:wght@400;500;600;700&display=swap");
```

- [ ] **Step 2: Replace the `@theme` block**

Replace the entire `@theme { … }` block (currently `apps/web/src/styles.css:8-33`) with the expanded token set. Keep the existing utility names that are already referenced across the app (`brand`, `brand-50…700`, `brand-fg`, `ink`, `muted`, `surface`, `canvas`, `line`, `radius-*`) and **add** the warm-shifted values, semantic colors, display font, and shadow scale:

```css
@theme {
  /* Brand — violet ramp (unchanged names, lightly warmed) */
  --color-brand-50: #f3f0ff;
  --color-brand-100: #e9e3ff;
  --color-brand-200: #d6ccff;
  --color-brand-400: #8b7bf0;
  --color-brand-500: #7967e8;
  --color-brand: #6d5ce0;
  --color-brand-600: #5b49cf;
  --color-brand-700: #4736ad;
  --color-brand-fg: #ffffff;
  --color-brand-soft: #efeafd;

  /* Neutrals / surfaces — warm paper */
  --color-ink: #2b2620;
  --color-muted: #8a8278;
  --color-surface: #ffffff;
  --color-canvas: #faf8f4;
  --color-line: #ece8e1;

  /* Semantic (new) */
  --color-success: #3f9b62;
  --color-success-soft: #e7f6ec;
  --color-warning: #c98a2b;
  --color-warning-soft: #f8efdd;
  --color-danger: #d2553f;
  --color-danger-soft: #fbe9e4;

  /* Type */
  --font-sans: "DM Sans", ui-sans-serif, system-ui, sans-serif;
  --font-display: "Bricolage Grotesque", "DM Sans", ui-sans-serif, system-ui, sans-serif;

  /* Radius (unchanged) */
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 10px;
  --radius-xl: 12px;
  --radius-2xl: 16px;
  --radius-card: 14px;

  /* Shadow scale (new) — soft, warm-tinted */
  --shadow-sm: 0 1px 2px rgba(60, 40, 20, 0.06);
  --shadow-card: 0 4px 16px -10px rgba(60, 40, 20, 0.30);
  --shadow-pop: 0 12px 34px -16px rgba(60, 40, 20, 0.40);
}
```

Leave everything below the `@theme` block (the `:root`, `body`, `[data-background-style]`, `.q-theme-*` rules, focus and reduced-motion rules) **unchanged** — those belong to the renderer/theme engine, which is out of scope.

- [ ] **Step 3: Typecheck**

Run: `pnpm --filter @qub/web typecheck`
Expected: completes with no errors.

- [ ] **Step 4: Visual check**

Log in (helper above), screenshot the dashboard:

```bash
npx --no-install playwright-cli screenshot --filename=.superpowers/t1-dashboard.png
```

Expected: canvas reads warmer (`#faf8f4`); brand violet now `#6d5ce0`. Layout unchanged. (Buttons may still look dark — fixed in Task 2.)

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/styles.css
git commit -m "feat(web): warm design tokens, semantic colors, shadow scale, display font"
```

---

## Task 2: Button — violet pill + variants

**Files:**
- Modify: `apps/web/src/components/ui/button.tsx:10-30`

**Constraint:** keep the variant names (`default`, `brand`, `outline`, `ghost`, `link`) and `size` keys exactly — call sites across `features/` and `routes/` depend on them. Change styling only.

- [ ] **Step 1: Restyle `buttonVariants`**

Replace the `cva(...)` definition (lines 10–30) with the pill + violet primary version:

```tsx
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold tracking-[-0.015em] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:translate-y-px",
  {
    variants: {
      variant: {
        default: "bg-brand text-brand-fg shadow-[0_6px_16px_-8px_rgba(109,92,224,.7)] hover:bg-brand-600",
        brand: "bg-brand text-brand-fg shadow-[0_6px_16px_-8px_rgba(109,92,224,.7)] hover:bg-brand-600",
        outline: "border border-line bg-surface text-ink hover:border-ink/25 hover:bg-canvas",
        ghost: "text-brand hover:bg-brand-soft",
        link: "text-brand underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-5 py-2",
        sm: "h-9 px-4",
        lg: "h-12 px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
```

- [ ] **Step 2: Typecheck** — `pnpm --filter @qub/web typecheck` → no errors.

- [ ] **Step 3: Visual check** — log in, screenshot dashboard. Expected: "Create a form" is now a **violet pill** with a soft shadow; outline/ghost buttons match the mockup.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/ui/button.tsx
git commit -m "feat(web): violet pill button with primary/outline/ghost variants"
```

---

## Task 3: Input — warm field + violet focus

**Files:**
- Modify: `apps/web/src/components/ui/input.tsx:10-13`

- [ ] **Step 1: Restyle the input class**

Replace the `cn(...)` class string (the long first argument, lines 11) with:

```tsx
    className={cn(
      "flex h-11 w-full rounded-xl border border-line bg-canvas px-3.5 py-2 text-sm font-medium text-ink shadow-sm placeholder:font-normal placeholder:text-muted/70 transition-all duration-200 hover:border-ink/20 focus-visible:border-brand focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-100 disabled:opacity-50 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger-soft",
      className,
    )}
```

- [ ] **Step 2: Typecheck** — `pnpm --filter @qub/web typecheck` → no errors.

- [ ] **Step 3: Visual check** — open `http://localhost:5173/login`, screenshot. Expected: warm-canvas field, rounded `xl`, violet focus ring on focus; invalid state uses the danger token.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/ui/input.tsx
git commit -m "feat(web): warm input field with violet focus ring"
```

---

## Task 4: Workspace chrome — sidebar + active nav pill

**Files:**
- Modify: `apps/web/src/components/app/SidebarNav.tsx:32-33`
- Modify: `apps/web/src/components/app/WorkspaceShell.tsx` (sidebar container background — find the `<aside>`/sidebar wrapper)

- [ ] **Step 1: Restyle nav items**

In `SidebarNav.tsx`, replace the `className` (line 32) and `activeProps` (line 33) on the `<Link>`:

```tsx
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-black/[0.04] hover:text-ink"
          activeProps={{ className: "bg-surface text-ink shadow-sm" }}
```

(Active item becomes a white pill with a soft shadow on the warm sidebar — replacing the old dark `bg-ink` pill.)

- [ ] **Step 2: Warm the sidebar background**

Open `apps/web/src/components/app/WorkspaceShell.tsx`, locate the sidebar/`<aside>` container. If it uses `bg-surface`/`bg-white`/`bg-canvas`, set it to the warm sidebar tone by adding an inline style or a utility. Use a one-off Tailwind arbitrary value for the warm tint:

```tsx
className="… bg-[#f3efe9] …"   // warm sidebar; keep existing width/border/layout classes
```

If the sidebar border is a hard line, soften it to `border-line`.

- [ ] **Step 3: Typecheck** — `pnpm --filter @qub/web typecheck` → no errors.

- [ ] **Step 4: Visual check** — log in, screenshot. Expected: warm sidebar, active "Forms" item is a white pill with shadow, inactive items muted.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/app/SidebarNav.tsx apps/web/src/components/app/WorkspaceShell.tsx
git commit -m "feat(web): warm sidebar with white active-nav pill"
```

---

## Task 5: Dashboard polish

**Files:**
- Modify: `apps/web/src/routes/_app.workspaces.$wsSlug.index.tsx`

- [ ] **Step 1: Apply the display font to the workspace title**

Find the workspace `<h1>` ("Admin One's workspace"). Add the display font + tighter tracking to its className:

```tsx
className="font-display text-3xl font-bold tracking-[-0.02em] text-ink"
```

(`font-display` resolves to the `--font-display` token from Task 1. If a `font-display` utility isn't auto-generated, use `[font-family:var(--font-display)]`.)

- [ ] **Step 2: Restyle the form cards**

Locate the form card element in the grid. Ensure each card uses: `bg-surface border border-line rounded-[14px] shadow-card` and the card title uses `font-display font-semibold`. Status badges should use the soft semantic tints: Live → `bg-success-soft text-success`, Draft → `bg-brand-soft text-brand`, Closed → `bg-line text-muted`. Wherever a badge utility class already exists, update its color classes to these tokens rather than duplicating markup.

- [ ] **Step 3: Empty state**

If an empty state exists (no forms), give its heading `font-display` and ensure the primary CTA is `<Button>` (violet pill from Task 2). If none exists, skip — do not invent new copy.

- [ ] **Step 4: Typecheck** — `pnpm --filter @qub/web typecheck` → no errors.

- [ ] **Step 5: Visual check** — log in, screenshot dashboard; compare to `design-system.html` mockup. Expected: display-font title, warm cards with soft shadow, token-colored status pills.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/routes/_app.workspaces.$wsSlug.index.tsx
git commit -m "feat(web): modernize dashboard header, cards, and status pills"
```

---

## Task 6: Builder chrome polish

**Files:**
- Modify: `apps/web/src/features/builder/BuilderTopBar.tsx`
- Modify: `apps/web/src/features/builder/CenterPreview.tsx` (panel framing only)

- [ ] **Step 1: Top bar**

In `BuilderTopBar.tsx`, align the bar to the new language: `bg-surface border-b border-line`, the form-title text in `font-display font-semibold`, and confirm action buttons use the `<Button>` variants (Publish = `default` violet pill, secondary actions = `outline`). Do not change the bar's structure or handlers.

- [ ] **Step 2: Panel framing**

In `CenterPreview.tsx`, ensure the three-pane frame uses `bg-canvas` for the workspace area and `border-line` for panel dividers (replace any hard `border-gray-*`/`bg-white` with the tokens). Spacing/structure unchanged.

- [ ] **Step 3: Typecheck** — `pnpm --filter @qub/web typecheck` → no errors.

- [ ] **Step 4: Visual check** — log in, navigate to a form's builder: open the dashboard, click a form card, land on `/form/{id}/create`. Screenshot. Expected: warm top bar, display-font title, violet Publish pill, soft panel dividers.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/features/builder/BuilderTopBar.tsx apps/web/src/features/builder/CenterPreview.tsx
git commit -m "feat(web): refresh builder top bar and panel framing"
```

---

## Task 7: Auth pages polish

**Files:**
- Modify: `apps/web/src/routes/login.tsx`
- Modify: `apps/web/src/routes/signup.tsx`

- [ ] **Step 1: Headline + card**

In both files, give the page headline (`<h1>` — "Welcome back" / signup equivalent) `font-display text-3xl font-bold tracking-[-0.02em]`. Ensure the auth card uses `bg-surface border border-line rounded-2xl shadow-card` on the warm `--color-canvas` page background. Inputs/buttons already inherit Tasks 2–3.

- [ ] **Step 2: Typecheck** — `pnpm --filter @qub/web typecheck` → no errors.

- [ ] **Step 3: Visual check** — open `http://localhost:5173/login` and `/signup`, screenshot each. Expected: display-font headline, warm card on warm canvas, violet primary button.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/routes/login.tsx apps/web/src/routes/signup.tsx
git commit -m "feat(web): modernize auth pages (display headline, warm card)"
```

---

## Task 8: Marketing header + hero polish

**Files:**
- Modify: `apps/web/src/components/app/MarketingHeader.tsx`
- Modify: `apps/web/src/routes/index.tsx` (hero section only)

- [ ] **Step 1: Header**

In `MarketingHeader.tsx`, set the bar to the new language: warm/transparent background over canvas, `border-line` if bordered, nav links in `text-muted hover:text-ink`, and the primary CTA as the `<Button>` violet pill. Structure unchanged.

- [ ] **Step 2: Hero**

In `routes/index.tsx`, give the hero headline `font-display` with a large size (e.g. `text-5xl md:text-6xl font-bold tracking-[-0.03em]`) and confirm the hero CTAs use `<Button>` variants. Keep existing copy and layout.

- [ ] **Step 3: Typecheck** — `pnpm --filter @qub/web typecheck` → no errors.

- [ ] **Step 4: Visual check** — open `http://localhost:5173/` (log out first or use a fresh context), screenshot. Expected: display-font hero, warm palette, violet CTA.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/app/MarketingHeader.tsx apps/web/src/routes/index.tsx
git commit -m "feat(web): modernize marketing header and hero"
```

---

## Task 9: Default theme presets refresh

**Files:**
- Modify: `apps/web/src/features/themes/presets.ts`

**Constraint:** values only — the `ThemePreset`/`CreateThemeInput` shape, the theme schema (`packages/shared/src/schemas/themes.ts`), and the renderer engine stay untouched. `Bricolage Grotesque` is already an accepted `fontFamily`.

- [ ] **Step 1: Add an on-brand "house" preset**

Prepend a preset to the `THEME_PRESETS` array that matches the new app brand so creators get a Qub-Forms-native option. Insert as the first array element:

```ts
  {
    name: "Qub Warm",
    description: "The Qub-Forms house style — warm paper, soft violet, rounded.",
    fontFamily: "Bricolage Grotesque",
    colors: { background: "#faf8f4", question: "#2b2620", answer: "#6d5ce0", button: "#6d5ce0", buttonText: "#ffffff" },
    alignment: "left",
    fieldSize: "lg",
    cornerRadius: 16,
    appearance: { backgroundStyle: "solid", surfaceStyle: "card", choiceStyle: "soft", buttonStyle: "soft", borderStyle: "thin", shadowStyle: "soft", spacing: "airy", motion: "subtle", artworkStyle: "line-orb", artworkPlacement: "bottom-right", artworkIntensity: "subtle" },
  },
```

(Verify each `appearance` value against the existing presets' allowed values — they're shown in `presets.ts` and validated by `themes.ts`. If `artworkStyle: "line-orb"` or any key differs from the schema enum, use a value already present in another preset.)

- [ ] **Step 2: Typecheck** — `pnpm --filter @qub/web typecheck` → no errors (this also type-checks the preset against `CreateThemeInput`).

- [ ] **Step 3: Visual check** — log in, go to a workspace's Themes tab (`/workspaces/{slug}/themes`), screenshot. Expected: "Qub Warm" appears first in the preset gallery and its swatch reads warm/violet.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/features/themes/presets.ts
git commit -m "feat(web): add Qub Warm house theme preset"
```

---

## Final verification

- [ ] `pnpm --filter @qub/web typecheck` → clean.
- [ ] Walk the full Playwright flow: marketing `/` → `/login` → dashboard → a builder → Themes tab. Screenshot each; confirm every surface reads "Soft & Warm" and matches the approved `design-system.html` mockup.
- [ ] Confirm no call sites broke (typecheck covers prop/variant API; spot-check that no page still renders a dark/near-black primary button).
- [ ] Confirm `prefers-reduced-motion` and `:focus-visible` rules in `styles.css` are still present and unmodified.

## Notes / risks

- Stay on `feature/theme-editor-enhancements`; keep commits scoped to the files above and do **not** sweep up the unrelated in-progress changes already in the working tree.
- If a `font-display` Tailwind utility isn't auto-generated from the `--font-display` token, fall back to the arbitrary property `[font-family:var(--font-display)]` — both are valid; pick one and use it consistently.
- Layout-polish tasks (4–8) intentionally change classes, not structure or handlers. If a file's existing markup already uses a shared badge/card component, edit that component once rather than each call site (DRY).
