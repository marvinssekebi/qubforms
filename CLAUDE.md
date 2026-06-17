# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Qub-Forms — a production-grade conversational form platform (Typeform clone) built to the spec in [`arch.md`](./arch.md). pnpm-workspace monorepo. `arch.md` is the authoritative spec; section references like "§6" in code comments point at it.

## Commands

Run from the repo root unless noted. Package manager is **pnpm** (v11+, Node ≥20).

```bash
pnpm dev            # web + api concurrently (web :5173, api :4000)
pnpm build          # build shared, then api, then web (order matters — see below)
pnpm typecheck      # tsc --noEmit across every package (-r)
pnpm lint           # eslint across every package

# Database (Postgres 16 via docker compose)
pnpm db:up / db:down       # start / stop the Postgres container
pnpm db:migrate            # apply migrations
pnpm db:generate           # regenerate migrations after editing the Drizzle schema
pnpm db:seed               # seed demo account + sample form + templates
pnpm --filter @qub/api db:seed:users   # seed 10 standalone accounts
```

**Tests** (Vitest) live in `packages/shared` and `apps/api`:

```bash
pnpm --filter @qub/shared test                 # all shared tests
pnpm --filter @qub/api test                    # all api tests
pnpm --filter @qub/shared test -- color.test   # a single test file (vitest name filter)
pnpm --filter @qub/shared exec vitest run path/to/file.test.ts   # one file by path
```

Single-package focus uses `pnpm --filter <name> <script>`. Package names: `@qub/web`, `@qub/api`, `@qub/shared`, `@qub/config`.

## Build order & why it matters

`@qub/shared` is consumed as raw TypeScript source (its `exports` point at `./src/index.ts`, not a `dist/`). Web (Vite) and api (tsx/tsup) compile it transitively, so there's no separate shared build step at dev time. `pnpm build` still builds shared first because the typecheck depends on it. If you add an export to shared, add it to `packages/shared/src/index.ts` — nothing is auto-barrelled.

The web `build`/`typecheck` scripts run `tsr generate` first: TanStack Router generates `apps/web/src/routeTree.gen.ts` from the file-based routes. Don't hand-edit that file.

## Architecture

Three runtime layers plus shared code:

- **`packages/shared`** — the source of truth. Zod schemas, TS types, constants, the **logic engine** (`logic/engine.ts`), recall/piping (`logic/recall.ts`), field registry (`fields/`), result aggregators (`results/`), CSV serialization, and the TanStack Query key factory (`query-keys.ts`). Imported by both web and api.
- **`apps/api`** — Express 5 + Drizzle ORM + Postgres + Socket.IO + node-cron.
- **`apps/web`** — React 19 + Vite + TanStack Router/Query + Tailwind v4. This is **both** the creator/builder app and the public form renderer.

### The one-engine-two-callers rule (most important invariant)

The logic engine and answer validation live only in `packages/shared`. The renderer (`apps/web/src/renderer/`) navigates the form with it client-side; the API re-runs the *same* engine authoritatively on submit. Never fork this logic into web or api — client and server must never diverge, and **the API is always authoritative**. "Never trust the client" (spec §4) is enforced independently in API middleware/services even when the web app already checks.

### Publish snapshots

Publishing copies the renderable form structure into `forms.publishedSnapshot`. The public renderer serves the snapshot, never the draft — so in-progress builder edits never leak to live respondents. When touching form structure, be clear whether you're working on the draft or the published snapshot.

### API request layering

`routes/ → controllers/ → services/`. Routes wire URL + Zod `validate({ params, body, query })` + `asyncHandler` + middleware; controllers are thin (pull `req.auth`, `req.workspace`, `req.params`, call a service, shape the response); services hold all business logic and DB access. Errors are thrown as typed helpers from `http/errors.ts` and caught by the central `error-handler`. Auth/workspace context is attached by middleware (`middleware/auth.ts`, `middleware/workspace.ts`) — `requireWorkspace` resolves a workspace + role, `requireRole(min)` gates by the `owner > admin > member` hierarchy (`ROLE_RANK`).

### Server bootstrap

`app.ts` builds the Express app (helmet, CORS locked to `WEB_ORIGIN`, `/uploads` static, rate limiting, routers). `index.ts` wraps it in an HTTP server, attaches Socket.IO (live Results: clients `results:join` a `form:{id}:results` room, receive `response:new` on submit — see `lib/realtime.ts`), and calls `startScheduler()` (node-cron: webhook delivery retries with backoff, scheduled form auto-close, partial-response cleanup).

### Drizzle / database

Schema is in `apps/api/src/db/schema/` (split by domain: `identity`, `forms`, `responses`, `integrations`, `uploads`). `drizzle.config.ts` uses `casing: "snake_case"` — write camelCase in the schema, columns are snake_case. After editing schema run `pnpm db:generate` (emits SQL + snapshot to `apps/api/drizzle/`) then `pnpm db:migrate`. Don't hand-write migration SQL.

### Env

`apps/api/src/env.ts` validates all environment variables with Zod at boot and crashes loudly on misconfig. Add new env vars to that schema, not just `.env`. Swappable subsystems are env-selected: storage (`STORAGE_DRIVER` local/s3 via the `StorageProvider` interface in `lib/storage.ts`) and email (`MAIL_TRANSPORT` console/file/smtp).

### Web app structure

`routes/` is TanStack Router file-based routing (`_app.*` = authenticated shell, `to.$slug` = public form, etc.). `features/` holds feature modules (builder, results, insights, connect, themes, settings, …). `renderer/` is the public conversational form runtime. `lib/api.ts` is the fetch client; server state goes through TanStack Query keyed by the shared `query-keys.ts` factory. Path alias `@/` → `apps/web/src`.

## Conventions

- **No `any`.** ESLint sets `@typescript-eslint/no-explicit-any` to `error` (spec requirement). `consistent-type-imports` and unused-vars (allowing `_`-prefixed) are also enforced.
- **`noUncheckedIndexedAccess` is on.** Indexed access returns `T | undefined`; handle it.
- **Enums declared once.** Canonical enums are `as const` readonly tuples in `packages/shared/src/constants.ts`, each powering both a Zod `z.enum(...)` and a derived TS union. Add new enum members there, never inline a parallel list.
- **UI uses native HTML controls, not a component library** (no Radix/shadcn). `apps/web/src/components/ui/` wraps native elements (`button`, `input`, …) with `class-variance-authority` + Tailwind. Keep that constraint when adding UI.
- **Field types are registry-driven.** Adding/changing a question type touches `packages/shared/src/fields/` (registry metadata, properties/answers schemas) plus the renderer and builder settings — the registry is the hub.

## Public API & webhooks

`/api/v1` is the external REST surface, authenticated with `Authorization: Bearer qbf_…` keys (created in Settings → API, see `middleware/apikey.ts`). Webhooks sign each payload HMAC-SHA256 in the `Qub-Signature` header.
