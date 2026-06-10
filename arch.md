# Qub-Forms — Production-Ready TypeForm Clone: Complete Build Prompt & Plan

> Use this document as the master prompt/spec for building Qub-Forms end to end. Nothing here is optional, mocked, or stubbed. Every feature must be fully wired from the UI through the API to PostgreSQL. The app must look, feel, and behave like Typeform.

---

## 1. Mission Statement

Build **Qub-Forms**, a full-stack, production-ready clone of Typeform. It is a conversational form platform where creators build beautiful one-question-at-a-time forms, share them via link or embed, and analyze responses — with logic jumps, themes, partial submissions, analytics, webhooks, and team workspaces.

**Non-negotiables:**

- No mock data, no stubbed endpoints, no `// TODO` placeholders, no hardcoded fixtures. Every screen reads and writes real data through the API and PostgreSQL.
- The public form-filling experience must replicate Typeform's signature UX: one question at a time, smooth vertical slide animations, full keyboard navigation, letter-key shortcuts for choices, progress indicator, and instant validation.
- Every feature listed in Section 5 ships working. If a feature has an edge case (e.g., logic jump to a deleted question), handle it gracefully.
- Production concerns are first-class: auth, authorization, validation, rate limiting, error handling, transactions, indexes, file storage, and environment-based config.

---

## 2. Tech Stack (exact)

### Frontend (`apps/web`)
- **React 19** + **TypeScript** (strict mode)
- **Vite** (latest) as the build tool
- **TanStack Router** (latest, code-based or file-based routing — use file-based with the Vite plugin) for all routing, including search-param-driven state (builder panels, results filters, pagination)
- **TanStack Query** (latest) for all server state — queries, mutations, optimistic updates, infinite queries for response tables
- **shadcn/ui** + **Tailwind CSS** (latest) for the creator dashboard/builder UI
- **Framer Motion** (motion) for the public form renderer's slide transitions and micro-interactions
- **Zod** for shared schema validation (shared package)
- **dnd-kit** for drag-and-drop question reordering in the builder
- **Recharts** for analytics charts in Results
- **TipTap** (minimal) for rich question/description text (bold, italic, links)

### Backend (`apps/api`)
- **Node.js** (latest LTS) + **TypeScript**
- **Express 5** (or Hono — pick one and be consistent; Express assumed below) with a clean layered structure: `routes → controllers → services → db`
- **PostgreSQL 16+**
- **Drizzle ORM** (latest) + **drizzle-kit** for migrations — all schema lives in code, migrations generated and committed
- **Zod** request validation middleware on every route (shared schemas with frontend via a `packages/shared` workspace)
- **Argon2** for password hashing
- **JWT access token (15 min) + rotating refresh token (httpOnly cookie, 30 days)** auth, with a `sessions` table for revocation
- **Multer + local disk storage abstraction** behind a `StorageProvider` interface (implement `LocalStorage` fully; design the interface so S3 can be swapped in via env)
- **Nodemailer** with SMTP env config for transactional email (invites, self-notifications, respondent notifications). In dev, use a console/file transport that still exercises the same code path — not a stub: the email service is real, the transport is configurable.
- **node-cron** for scheduled jobs (form close dates, partial-response cleanup)
- **Socket.IO** for live "Results" updates (new responses appear in real time on the Results page)

### Monorepo
- **pnpm workspaces**: `apps/web`, `apps/api`, `packages/shared` (zod schemas, types, constants), `packages/config` (eslint/tsconfig)
- Root scripts: `pnpm dev` (runs web + api concurrently), `pnpm build`, `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:seed` (seed = one demo account + template forms, clearly real data inserted via the same services the app uses)

---

## 3. Database Schema (Drizzle / PostgreSQL)

Define all tables in `apps/api/src/db/schema/`. Use `uuid` primary keys (`defaultRandom()`), `timestamptz` for all timestamps, and proper foreign keys with `onDelete` behavior. Add indexes noted below.

### Identity & Teams
- **users**: id, email (unique, citext), passwordHash (nullable for OAuth-only), name, avatarUrl, emailVerifiedAt, createdAt, updatedAt
- **sessions**: id, userId FK, refreshTokenHash, userAgent, ip, expiresAt, revokedAt, createdAt — index on userId
- **email_verification_tokens** / **password_reset_tokens**: id, userId, tokenHash, expiresAt, usedAt
- **workspaces**: id, name, slug (unique), ownerId FK, createdAt
- **workspace_members**: workspaceId FK, userId FK, role enum (`owner | admin | member`), composite PK, invitedAt, joinedAt
- **workspace_invites**: id, workspaceId, email, role, tokenHash, expiresAt, acceptedAt

### Forms
- **forms**: id, workspaceId FK, createdBy FK, title, slug (unique, used in public URL `/to/:slug`), status enum (`draft | published | closed`), publishedAt, closedAt, closeAt (scheduled close), responseLimit (nullable int), settings jsonb (see below), themeId FK, isTemplate boolean, templateCategory, createdAt, updatedAt — index on workspaceId, index on slug
  - `settings` jsonb: `{ showProgressBar, progressStyle: 'percentage'|'proportion', showQubFormsBranding, navigationArrows, allowMultipleSubmissionsPerDevice, language, redirectUrl, metaTitle, metaDescription, metaImageUrl, notifySelfEmails: string[], respondentNotification: { enabled, toFieldId, subject, body } }`
- **fields** (questions): id, formId FK, type enum (full list in §5.1), title, description, ref (stable short id used by logic/answers), required boolean, position (fractional-index string for cheap reordering), properties jsonb (type-specific config: choices[], steps, scale labels, allowMultiple, allowOther, maxChars, dateFormat, currency, acceptedFileTypes, maxFileSizeMb, rows for matrix, etc.), attachment jsonb (image/video URL + layout: `stack | float-left | float-right | split | wallpaper`), createdAt, updatedAt — index on (formId, position)
- **welcome_screens** / **thankyou_screens**: id, formId FK, title, description, buttonText, attachment jsonb, properties jsonb (thankyou: showButton, buttonLink, shareIcons, autoRedirectSeconds). A form has one welcome screen (optional) and one or more thank-you screens (logic can route to different endings).
- **logic_rules**: id, formId FK, fieldRef (nullable — null = "after all fields" fallback), position, conditions jsonb (condition tree: `{ op: 'and'|'or', clauses: [{ fieldRef|variable, operator: 'is'|'is_not'|'contains'|'begins_with'|'gt'|'lt'|'gte'|'lte'|'is_answered'|'is_not_answered', value }] }`), actions jsonb (`[{ type: 'jump', toRef } | { type: 'add'|'subtract'|'multiply'|'set', variable, value } ]`)
- **form_variables**: id, formId FK, name (`score`, `price`, custom), type (`number | string`), defaultValue
- **hidden_fields**: id, formId FK, name (captured from query string at submission time)
- **themes**: id, workspaceId FK (null = built-in gallery theme), name, fontFamily, colors jsonb (question, answer, button, buttonText, background), backgroundImageUrl, backgroundBrightness, alignment (`left | center`), fieldSize (`sm | md | lg`), cornerRadius, createdAt. Seed ~12 built-in themes mirroring Typeform's gallery.

### Responses
- **responses**: id, formId FK, status enum (`partial | completed`), startedAt, submittedAt, durationSeconds, metadata jsonb (userAgent, deviceType, referer, ipHash), hiddenFieldValues jsonb, variableValues jsonb (final variable state, incl. score), createdAt — index on (formId, status, submittedAt)
- **answers**: id, responseId FK (cascade delete), fieldId FK, fieldRef, type, value jsonb (normalized shape per type: `{ text } | { number } | { boolean } | { choices: { labels[], other? } } | { date } | { email } | { url } | { phone } | { fileUrl, fileName, sizeBytes } | { payment: {...} } | { matrix: {...} }`), createdAt — unique (responseId, fieldId)
- **form_view_events**: id, formId, kind enum (`view | start | submit`), occurredAt, deviceType, ipHash — powers funnel analytics (views → starts → submissions → completion rate, avg time). Index on (formId, kind, occurredAt).

### Integrations & API
- **webhooks**: id, formId FK, url, secret, enabled, createdAt
- **webhook_deliveries**: id, webhookId FK, responseId FK, status (`pending | success | failed`), attempts, lastAttemptAt, responseCode, payload jsonb — retry with exponential backoff (1m, 5m, 30m, 2h, 8h) via cron
- **api_keys**: id, workspaceId, name, keyHash, lastUsedAt, createdAt — powers a public REST API (`/api/v1/forms`, `/api/v1/forms/:id/responses`) like Typeform's

### File uploads
- **uploads**: id, workspaceId nullable, formId nullable, responseId nullable, kind (`field_attachment | theme_background | answer_file | avatar`), path, fileName, mimeType, sizeBytes, createdAt

Run `drizzle-kit generate` + `migrate`; commit migrations. Wrap multi-table writes (submit response + answers + events + variable state) in `db.transaction`.

---

## 4. Application Pages (full inventory — mirror Typeform)

### Public / Marketing
1. **`/` Landing page** — hero, product highlights, template showcase, pricing teaser, CTA to sign up. Polished, Typeform-grade visual quality.
2. **`/login`**, **`/signup`**, **`/forgot-password`**, **`/reset-password/:token`**, **`/verify-email/:token`**
3. **`/templates`** + **`/templates/:category`** — public template gallery (real template forms from DB, `isTemplate = true`), live preview modal, "Use this template" (clones into the user's workspace; prompts signup if logged out).

### Respondent (the heart of the clone)
4. **`/to/:slug`** — the public form renderer (detailed in §5.2). Also embeddable: **`/to/:slug?embed=standard|popup|slider`** adjusts chrome, plus a documented `<script>`/iframe embed snippet generator.
5. **Closed/limit-reached/404 states** — branded pages when a form is closed, over its response limit, or missing.

### Creator app (authenticated, workspace-scoped)
6. **`/workspaces/:wsSlug` Dashboard** — form list (grid/list toggle), search, sort (date/name/responses), folders optional-but-real if included, per-form card showing response count + completion rate, create form (scratch / template / duplicate), rename/duplicate/move/delete (soft-delete with trash? no — hard delete with confirm dialog), workspace switcher.
7. **Form workspace — four tabs, exactly like Typeform:**
   - **`/form/:formId/create`** — the Builder (§5.3)
   - **`/form/:formId/connect`** — Webhooks (create/edit/test-ping/delivery log with retry button) and the self/respondent **email notification** configuration
   - **`/form/:formId/share`** — public link with copy button, QR code (client-generated), embed snippet generator (standard/full-page/popup/slider with live preview), social share meta config, **hidden fields** UI (`/to/:slug?source=xxxx` builder)
   - **`/form/:formId/results`** — three sub-views:
     - **Insights**: big-number cards (views, starts, submissions, completion rate, avg time), time-series chart, per-question drop-off funnel
     - **Summary**: per-question aggregates (choice bar charts, rating/NPS averages and distributions, text answer lists, file lists)
     - **Responses**: virtualized/paginated table (TanStack Query infinite query) of completed + partial responses, column per question, row detail drawer, delete response, filter by date/completeness, **CSV export** (server-streamed), live insert via Socket.IO
8. **`/form/:formId/preview`** — full renderer against draft state, desktop/mobile toggle, never records analytics/responses.
9. **Settings**: **`/settings/account`** (name, avatar upload, email, password change, delete account), **`/settings/workspace`** (rename, members list, invite by email with role, remove member, leave), **`/settings/api`** (API keys create/revoke, webhook signing docs).

Route guards: TanStack Router `beforeLoad` checks auth (redirect to `/login?redirect=...`), and workspace-membership + role checks on workspace routes. The API independently enforces the same authorization — never trust the client.

---

## 5. Feature Specifications

### 5.1 Question types (all must work end to end: builder config → renderer → validation → storage → summary aggregation → CSV)
1. **Multiple Choice** (single/multi, vertical or "supersize" picture grid, randomize, "Other" option, letter-key shortcuts A/B/C…)
2. **Picture Choice** (image per option with upload, labels optional)
3. **Yes / No** (Y/N key shortcuts)
4. **Dropdown** (typeahead search inside the renderer, alphabetize toggle)
5. **Short Text** (maxChars)
6. **Long Text** (Shift+Enter for newline, Enter submits — exactly like Typeform)
7. **Email** (format validation)
8. **Phone Number** (country code selector with flags, basic E.164 validation)
9. **Number** (min/max)
10. **Date** (configurable format DD/MM/YYYY vs MM/DD/YYYY, segmented input)
11. **Rating** (1–10 max, icon choice: stars/hearts/thumbs, keyboard 1–9/0)
12. **Opinion Scale** (0/1 start, up to 11 steps, left/center/right labels)
13. **NPS** (fixed 0–10 with standard labels; summary computes the NPS score: %promoters − %detractors)
14. **Ranking** (drag to rank options; keyboard accessible)
15. **Matrix** (rows × columns, single-select per row)
16. **File Upload** (drag-drop, type/size limits from properties, real upload to storage, link in results)
17. **Website / URL**
18. **Legal** (I accept / I don't accept — "don't accept" can be a logic-jump source)
19. **Statement** (no answer; "Continue" button, quotation mark styling)
20. **Question Group** (a titled group whose child questions still render one-at-a-time after the group intro)
21. **Welcome Screen** and **Ending/Thank-you Screens** (multiple endings, routable via logic; endings support redirect URL and auto-redirect countdown)

Each type defines, in `packages/shared`: a zod **properties schema** (builder), a zod **answer schema** (renderer + API), a **summary aggregator** contract, and a **CSV serializer**. The API re-validates every submitted answer against the field's type and properties — client validation is UX only.

### 5.2 Public form renderer — the Typeform feel (highest bar in the project)
- One question per viewport. **Vertical slide transition** (outgoing question animates up, incoming slides in from below; reverse when navigating back) at ~400 ms with Typeform-style easing. Implement with Framer Motion `AnimatePresence`.
- **Keyboard-first**: `Enter` submits/continues ("press **Enter ↵**" hint next to OK buttons), `↑/↓` navigate between answered questions, letter keys select choices (visible key badges on options), `Y/N` for yes/no, digits for ratings/scales, `Esc` clears, `Tab` traversal correct. Auto-focus the input of every new question.
- **Mouse/touch**: floating up/down arrow navigation control bottom-right, swipe up/down on mobile.
- **Progress bar** (top, animated) honoring the form's percentage/proportion setting; hides on welcome/ending.
- **Inline validation**: shake + red message on invalid Enter ("Please fill this in", "Hmm… that email doesn't look right"), required enforcement, type-specific messages.
- **Theme application**: font, colors, background image with brightness overlay, alignment, field size, corner radius — all live from the form's theme. Load the Google Font dynamically.
- **Attachments/layouts**: question image/video rendered per layout (stack, float, split, wallpaper) responsively.
- **Logic engine (client mirror of server engine)**: evaluate the field's logic rules on answer; jump accordingly; maintain variable state (score/price/custom) for recall and routing; default linear progression otherwise. Back-navigation replays the answered path (don't show questions skipped by logic).
- **Piping/recall**: `@fieldRef` and `@variable` mentions in titles/descriptions render the respondent's earlier answer ("Nice to meet you, {{name}}!"). The builder inserts these via an @-mention menu.
- **Partial responses**: create a `partial` response on first answer; PATCH answers as the respondent progresses (debounced); flip to `completed` on submit with full server-side validation of the entire answer set and the logic path. Resume from `localStorage` token if they return (when multiple submissions are allowed).
- **Hidden fields** captured from query string on load, stored on the response.
- **Analytics beacons**: `view` on load, `start` on first interaction, `submit` on completion — POSTed to a public ingest endpoint (rate-limited, no auth).
- **States**: closed form, response-limit reached, draft (404 publicly), ending screen with share icons and optional redirect.
- **A11y**: focus management on slide change, `aria-live` validation messages, full keyboard operability, prefers-reduced-motion → crossfade instead of slide.
- Performance: the renderer route ships a lean bundle (code-split from the creator app); server endpoint `GET /api/public/forms/:slug` returns only published structure + theme (no creator data).

### 5.3 The Builder (`/create` tab)
Three-pane Typeform layout:
- **Left**: ordered question list (mini icons + truncated titles), drag-to-reorder (dnd-kit, fractional-index positions), add-content modal with the full searchable type gallery, duplicate/delete per question, welcome & endings sections pinned top/bottom.
- **Center**: live WYSIWYG preview of the selected question rendered by the *same* renderer components used publicly (theme applied). Title/description edited inline (TipTap minimal). Desktop/mobile preview toggle.
- **Right**: contextual panel — **Question** settings (type-specific properties, required toggle, image/video attachment with upload + layout picker) and **Logic** (rule builder UI: condition rows with field/operator/value selectors, AND/OR grouping, jump-to destination dropdown, variable operations; plus a simple "always jump to" default). A **Design** panel opens the theme gallery + custom theme editor (live preview, save as workspace theme).
- **Top bar**: editable form title, autosave status ("Saving… / Saved"), Preview button, **Publish** button (with "unpublished changes" dot when draft differs from published — store a `publishedSnapshot` jsonb on the form, copied at publish time; the public renderer always serves the snapshot).
- **Autosave**: every builder mutation is a TanStack Query mutation with optimistic update + debounced PATCH; rollback and toast on failure.
- **Form settings dialog**: progress bar, navigation, branding toggle, language, scheduled close date, response limit, redirect, meta/social card (with image upload).

### 5.4 Workspaces & collaboration
Multi-workspace per user; role-based authorization enforced in API middleware (`owner` > `admin` > `member`: members can build forms, admins manage members, owner manages workspace lifecycle). Email invites with secure tokens; invite acceptance flow for new and existing accounts.

### 5.5 Webhooks & API
On completed response: enqueue deliveries for enabled webhooks with HMAC-SHA256 signature header (`Qub-Signature`), full Typeform-style JSON payload (form, answers keyed by ref, hidden fields, variables, metadata). Delivery log UI with status, attempts, manual retry, and a "Send test request" button. Public REST API authenticated by API key (Bearer) for listing forms and paging responses.

### 5.6 Email notifications
Self-notifications (to configured addresses on each submission, with answer summary) and respondent notifications (to an Email-type answer, templated subject/body with recall placeholders). Real send pipeline via the configured transport.

---

## 6. API Surface (REST, `/api`)

Auth: `POST /auth/signup`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /auth/verify-email/:token`, `GET /me`, `PATCH /me`, `DELETE /me`.
Workspaces: CRUD `/workspaces`, members `/workspaces/:id/members`, invites `/workspaces/:id/invites` (+ `POST /invites/:token/accept`).
Forms: `GET/POST /workspaces/:id/forms`, `GET/PATCH/DELETE /forms/:id`, `POST /forms/:id/duplicate`, `POST /forms/:id/publish`, `POST /forms/:id/close`; nested CRUD for `fields` (incl. `PATCH /fields/:id/position`), `logic`, `variables`, `hidden-fields`, `welcome-screen`, `endings`; `themes` CRUD + gallery.
Results: `GET /forms/:id/responses` (cursor pagination, filters), `GET /forms/:id/responses/:rid`, `DELETE`, `GET /forms/:id/insights`, `GET /forms/:id/summary`, `GET /forms/:id/export.csv` (streamed).
Public: `GET /public/forms/:slug`, `POST /public/forms/:slug/responses` (start partial), `PATCH /public/responses/:id/answers`, `POST /public/responses/:id/submit`, `POST /public/forms/:slug/events`, `POST /public/uploads` (answer files, signed by response id).
Integrations: webhooks CRUD + `POST /webhooks/:id/test`, deliveries list + retry; API keys CRUD; `/api/v1/...` key-authenticated endpoints.
Uploads: `POST /uploads` (auth, multipart) → `{ id, url }`; static serving of stored files with correct content-type and immutable cache headers.

Conventions: zod-validated bodies/params/queries (400 with field errors), consistent error envelope `{ error: { code, message, details? } }`, per-route rate limits (strict on auth + public ingest), helmet, CORS locked to the web origin, request logging (pino), central error handler, healthcheck `GET /healthz`.

---

## 7. Frontend Architecture Notes

- TanStack Router file-based routes mirroring §4; pathless layout routes for auth guard and workspace shell; loaders prefetch via `queryClient.ensureQueryData`.
- Query-key factory in `packages/shared` style discipline: `['forms', formId]`, `['forms', formId, 'fields']`, `['responses', formId, filters]`… Mutations invalidate precisely; builder mutations use optimistic updates.
- Socket.IO client joins `form:{id}:results` room on the Results route; on `response:new`, prepend to the infinite query cache and bump insight counters.
- Renderer is a self-contained module (`/src/renderer`) consumed by both `/to/:slug` and builder preview — single source of truth for question rendering and answer validation.
- shadcn/ui for the creator app only; the public renderer uses bespoke themed components (Typeform's respondent UI doesn't look like a component library, and themes must restyle everything).
- Polished details everywhere: skeleton loaders, empty states with illustrations/CTAs, confirm dialogs for destructive actions, toasts (sonner), dark-mode-aware creator UI.

---

## 8. Build Phases (execute in order; each phase ends runnable and demoable)

1. **Foundation**: monorepo, tooling, Drizzle schema + migrations, auth end to end (signup/verify/login/refresh/reset), workspace creation on signup, app shell with guarded routing.
2. **Form CRUD + Builder core**: dashboard, form create/rename/duplicate/delete, builder three-pane layout, field CRUD with drag-reorder and autosave, all 20+ field types' settings panels, welcome/ending editors, publish snapshot flow.
3. **Renderer**: `/to/:slug` with full Typeform UX (animations, keyboard, validation, themes, attachments, progress), partial→complete response pipeline, hidden fields, analytics events, preview mode.
4. **Logic & variables**: rule builder UI, shared logic engine (client + authoritative server re-evaluation on submit), recall/piping, scoring, multiple endings.
5. **Results**: Insights, Summary aggregations per type, Responses table with infinite scroll + detail drawer + delete + CSV export, Socket.IO live updates.
6. **Share & Connect**: share tab (link, QR, embeds with snippet generator), webhooks + deliveries + retries, email notifications, hidden-fields UI.
7. **Teams & platform**: workspace settings, invites/roles, account settings, API keys + `/api/v1`, template gallery + landing page.
8. **Hardening**: rate limits, security headers, a11y pass, reduced-motion, error boundaries, 404/closed states, seed script, README with full setup (env vars, `docker-compose.yml` for Postgres, migration + seed + dev commands), production build verification.

---

## 9. Acceptance Criteria (treat as the test plan)

- A new user can sign up, verify email, land in their workspace, build a 10-question form using at least 8 different types, add a logic jump and a score variable, theme it, publish it, and open `/to/:slug` in an incognito window.
- The respondent experience: animations are smooth, Enter advances, letter keys pick choices, invalid email blocks with a friendly shake, progress bar fills, recall shows their name, the logic jump skips correctly, and the right ending screen shows their score.
- The creator sees the response appear live on the Results tab, correct aggregates in Summary, correct funnel in Insights, and can export a correct CSV.
- A configured webhook receives a signed payload; a wrong URL shows failed deliveries with retries; self-notification email fires.
- Closing the form (manually, scheduled, or via response limit) makes the public URL show the closed state.
- Inviting a teammate by email works; a `member` cannot manage workspace members (verified at the API, not just hidden in the UI).
- `pnpm build` succeeds for both apps with zero TypeScript errors; `drizzle-kit` migrations apply cleanly to a fresh database; no console errors in a full click-through.

---

## 10. Explicit "Do Not" List

- Do not return hardcoded arrays from any endpoint or component.
- Do not skip server-side validation/authorization because the client already checks.
- Do not use `any` to silence types; model the jsonb unions with discriminated zod schemas.
- Do not render builder previews with a different component set than the public renderer.
- Do not leave any page from §4 unbuilt or behind a "coming soon" banner.