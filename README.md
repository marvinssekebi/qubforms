# Qub-Forms

A production-grade, conversational form platform — a full Typeform clone built per [`arch.md`](./arch.md). Build beautiful one-question-at-a-time forms with logic, scoring, themes, real-time results, webhooks, email notifications, team workspaces, and a public API.

Monorepo (pnpm workspaces):

| Package | Purpose |
| --- | --- |
| `apps/web` | React 19 + Vite + TanStack Router/Query + Tailwind v4 — creator app **and** public renderer |
| `apps/api` | Express 5 + Drizzle ORM + PostgreSQL 16 + Socket.IO + node-cron API |
| `packages/shared` | Zod schemas, types, constants, the logic engine, summary aggregators, query-key factory — shared by web + api |
| `packages/config` | Shared TS/ESLint config |

## Features

- **Conversational renderer** — one question per viewport, vertical slide animations, full keyboard navigation, letter-key choices, live validation, theming, attachments, progress bar, `prefers-reduced-motion` fallback.
- **20+ question types** — multiple/picture choice, yes/no, dropdown, short/long text, email, phone, number, date, rating, opinion scale, NPS, ranking, matrix, file upload, website, legal, statement, question groups.
- **Builder** — three-pane editor, drag-to-reorder (dnd-kit), autosave, per-type settings, welcome/ending editors, publish-snapshot flow.
- **Logic & variables** — visual rule builder (conditions, AND/OR, jumps, multiple endings), form variables/scoring, recall/piping (`@ref`). The engine in `packages/shared` is the single source of truth: the renderer navigates with it and the API re-evaluates it authoritatively on submit.
- **Results** — Insights (funnel, time-series), per-type Summary aggregates, a cursor-paginated Responses table with detail drawer, delete, CSV export (server-streamed), and **live updates via Socket.IO**.
- **Share & Connect** — public link + QR, embed snippets, social meta, hidden fields; webhooks with HMAC-SHA256 signing, delivery log, retries (exponential backoff via cron); self + respondent **email notifications**.
- **Teams & platform** — multi-workspace, role-based invites (owner/admin/member), account settings, API keys + a public `/api/v1`, and a template gallery.
- **Hardening** — rate limits, Helmet, CORS lock, real file storage, error boundary + status-aware error pages, a11y pass, scheduled form-close + partial cleanup.

## Prerequisites

- Node.js ≥ 20 (tested on 24)
- pnpm ≥ 9 (`npm i -g pnpm`)
- PostgreSQL 16 — easiest via Docker (`docker compose up -d`)

## Setup

```bash
pnpm install

# 1. Start Postgres (or point DATABASE_URL at your own instance)
docker compose up -d            # or: pnpm db:up

# 2. Configure the API
cp apps/api/.env.example apps/api/.env
#   …and set strong JWT secrets in apps/api/.env

# 3. Apply migrations (creates the citext extension + all tables)
pnpm db:migrate

# 4. (Optional) Seed a demo account + sample form + templates
pnpm db:seed                    # demo@qubforms.test / QubForms123

# 5. Run web + api together
pnpm dev
```

- Web: http://localhost:5173
- API: http://localhost:4000 (healthcheck: `/healthz`)

The Vite dev server proxies `/api` and `/socket.io` → `:4000`, so auth cookies are same-origin and live Results work in dev.

## Seed accounts

All seeded accounts share the password **`QubForms123`** and live on the `@qubforms.test` domain (local dev only). The seeds run through the real `signup` service, so each account owns its own workspace. Re-running a seed is idempotent — existing accounts are skipped.

`pnpm db:seed` creates the demo account (plus the sample form + templates):

| Name | Email | Password |
| --- | --- | --- |
| Demo Creator | `demo@qubforms.test` | `QubForms123` |

`pnpm --filter @qub/api db:seed:users` creates 10 standalone accounts:

| Name | Email | Password |
| --- | --- | --- |
| Admin One | `admin1@qubforms.test` | `QubForms123` |
| Admin Two | `admin2@qubforms.test` | `QubForms123` |
| Admin Three | `admin3@qubforms.test` | `QubForms123` |
| User One | `user1@qubforms.test` | `QubForms123` |
| User Two | `user2@qubforms.test` | `QubForms123` |
| Maya Patel | `maya.patel@qubforms.test` | `QubForms123` |
| Liam O'Brien | `liam.obrien@qubforms.test` | `QubForms123` |
| Sofia Rossi | `sofia.rossi@qubforms.test` | `QubForms123` |
| Noah Kim | `noah.kim@qubforms.test` | `QubForms123` |
| Amara Okafor | `amara.okafor@qubforms.test` | `QubForms123` |

> The "Admin/User" naming is cosmetic — QubForms has no global admin role, only per-workspace roles (owner/admin/member).

## Environment (`apps/api/.env`)

| Var | Default | Notes |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `WEB_ORIGIN` | `http://localhost:5173` | CORS lock + email links |
| `API_PUBLIC_URL` | `http://localhost:4000` | Base for absolute upload URLs |
| `DATABASE_URL` | — | Postgres connection string |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | — | 24+ char secrets (rotate in prod) |
| `COOKIE_SECURE` | `false` | `true` behind HTTPS |
| `STORAGE_DRIVER` | `local` | `local` implemented; `s3` swappable via the `StorageProvider` interface |
| `STORAGE_LOCAL_DIR` | `./uploads` | Where local uploads are written + served from `/uploads` |
| `MAIL_TRANSPORT` | `console` | `console` \| `file` \| `smtp` |
| `MAIL_FROM`, `MAIL_FILE_DIR`, `SMTP_*` | — | Email transport config |

## Email in development

The email service is real with a configurable transport (`MAIL_TRANSPORT`):

- `console` (default) — logs the message + verification/reset/invite link
- `file` — writes `.html` files to `apps/api/.mail/`
- `smtp` — sends via the configured SMTP server

## Public API (`/api/v1`)

Create a key in **Settings → API**, then authenticate with a Bearer header:

```bash
curl -H "Authorization: Bearer qbf_…" http://localhost:4000/api/v1/forms
curl -H "Authorization: Bearer qbf_…" http://localhost:4000/api/v1/forms/{formId}/responses
```

Webhooks sign each payload with HMAC-SHA256 in the `Qub-Signature` header — verify it with the webhook's signing secret from the Connect tab.

## Useful scripts

```bash
pnpm dev            # web + api concurrently
pnpm build          # typecheck + build all packages
pnpm typecheck      # typecheck every package
pnpm db:generate    # regenerate migrations from the Drizzle schema
pnpm db:migrate     # apply migrations
pnpm db:seed        # seed demo data + templates via the real services
pnpm --filter @qub/api db:seed:users  # seed 10 standalone accounts (see Seed accounts)
pnpm db:up / db:down  # start / stop the Postgres container
```

## Architecture notes

- **One engine, two callers.** The logic engine and answer validation live in `packages/shared`; the renderer and the API import the *same* code, so client and server can never diverge (the API is always authoritative on submit).
- **Publish snapshots.** Publishing copies the renderable structure into `forms.publishedSnapshot`; the public renderer serves the snapshot, so draft edits never leak to live respondents.
- **Storage abstraction.** Files go through a `StorageProvider` (`apps/api/src/lib/storage.ts`); `LocalStorage` is implemented and S3 can be dropped in without touching callers.
- **Background jobs.** `node-cron` retries failed webhook deliveries (1m/5m/30m/2h/8h backoff), auto-closes scheduled forms, and cleans up abandoned partial responses.

## Branding

Qub-Forms branding is a first-class feature: the cube logo/wordmark (`apps/web/src/components/brand/`) appears across the app and emails, and the **"Powered by Qub-Forms" badge** on public forms is gated by each form's `settings.showQubFormsBranding` toggle (default on).
