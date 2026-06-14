# Trash / Archive — Design

**Date:** 2026-06-14
**Status:** Approved (design); ready for implementation planning
**Scope:** Spec A of the deferred Tier-2/3 work. Trash (soft-delete) for **forms** only. Workspace Insights and Integrations rollups are a separate spec (Spec B).

## Problem

Deleting a form is currently irreversible: `deleteForm` ([form.service.ts:268](apps/api/src/services/forms/form.service.ts#L268)) runs `db.delete(forms)`, cascading away fields, responses, and everything else. There is no undo. We want a Trash: deleting moves a form to a recoverable state, restorable for 30 days, after which it is permanently purged.

## Decisions (from brainstorming)

1. **Trash only** — no separate "Archive" state. One `deletedAt` column.
2. **Purge after 30 days**, via the existing daily scheduler (which already runs a 30-day partial-response cleanup).
3. **Permissions:** admin+ to trash, restore, and permanently delete — same bar as today's `deleteForm`.
4. **Guard placement:** add the soft-delete guard at the `getFormForUser` chokepoint (every authed single-form operation flows through it) plus explicit guards on the handful of list/public queries that bypass it.
5. **Trash sidebar item** lives in the **main nav list** alongside Forms / Templates / Themes / Members.
6. Trash applies to **forms** only. Response deletion (`deleteResponse`) stays a hard delete (out of scope).

## Architecture

### 1. Schema + migration

Add one nullable column to the `forms` table ([db/schema/forms.ts](apps/api/src/db/schema/forms.ts)):

```ts
deletedAt: timestamp("deleted_at", { withTimezone: true }), // null = active
```

Generate the migration with `pnpm --filter @qub/api db:generate` and apply with `db:migrate`. No new index needed — trash listing reuses `forms_workspace_id_idx` and filters in memory-cheap fashion on `deletedAt`.

### 2. Service layer (`form.service.ts`)

- **`getFormForUser(userId, formId, minRole = "member", opts?: { includeTrashed?: boolean })`** — after loading the form, if `form.deletedAt != null` and `!opts.includeTrashed`, throw `notFound("Form not found.")`. This makes every builder/results/publish/connect/share path reject trashed forms with no per-site change. Restore and purge pass `includeTrashed: true`.
- **`deleteForm`** → soft delete: `update(forms).set({ deletedAt: new Date() }).where(eq(forms.id, formId))`. Still requires `minRole "admin"`. (Idempotent: deleting an already-trashed form is a no-op-ish reset of `deletedAt`.)
- **`listForms(workspaceId)`** → add `and(eq(workspaceId), isNull(forms.deletedAt))`.
- **`listTrashedForms(workspaceId): Promise<TrashedFormDto[]>`** — `isNotNull(forms.deletedAt)`, ordered `deletedAt desc`; returns `{ id, title, deletedAt, expiresAt }` where `expiresAt = deletedAt + 30d`.
- **`restoreForm(userId, formId)`** — `getFormForUser(..., "admin", { includeTrashed: true })`; if not trashed, `notFound`; else `set({ deletedAt: null, updatedAt: now })`.
- **`purgeForm(userId, formId)`** — `getFormForUser(..., "admin", { includeTrashed: true })`; the real `db.delete(forms)` (cascades). Allowed whether or not currently trashed? **No** — only purges forms already in trash (guard: require `deletedAt != null`, else `400`/`notFound`) to avoid an accidental hard-delete bypass of trash.
- **`emptyTrash(userId, workspaceId)`** — admin+ in that workspace; `db.delete(forms).where(and(eq(workspaceId), isNotNull(deletedAt)))`.

### 3. Exclusion sites (explicit `isNull(deletedAt)` guards)

These bypass `getFormForUser`, so each needs the guard (verified call sites):

- Public serving by slug + by id: [public.service.ts:45, 198, 329](apps/api/src/services/public.service.ts#L45)
- Templates list: [template.service.ts:13](apps/api/src/services/template.service.ts#L13)
- Digests (two queries): [digest.service.ts:92, 177](apps/api/src/services/digest/digest.service.ts#L92)
- v1 public API form fetch: [v1.controller.ts:19](apps/api/src/controllers/v1.controller.ts#L19)

`uniqueSlug` ([form.service.ts:199](apps/api/src/services/forms/form.service.ts#L199)) and `useTemplate`'s template lookup may keep seeing all rows — harmless (slug uniqueness should still consider trashed forms to avoid collisions on restore; template lookup is id-specific and admin-controlled).

### 4. Scheduler purge

In `services/scheduler.ts`, add a daily job beside the existing cleanup: hard-delete forms where `deletedAt < now() - interval '30 days'`. Log the count purged.

### 5. API endpoints

On the existing routers (forms router for per-form, workspaces router for per-workspace), guarded by the current auth/role middleware:

```
GET    /api/workspaces/:id/trash        → listTrashedForms   (member+ can view)
POST   /api/forms/:id/restore           → restoreForm        (admin+)
DELETE /api/forms/:id/permanent         → purgeForm          (admin+)
DELETE /api/workspaces/:id/trash        → emptyTrash         (admin+)
```

### 6. Shared types

Add to `packages/shared/src/dto.ts`:

```ts
export interface TrashedFormDto {
  id: string;
  title: string;
  deletedAt: string;   // ISO
  expiresAt: string;   // ISO (deletedAt + 30 days)
}
```

Plus a query-key entry in `qk` for the trash list.

### 7. Web

- **Route:** `apps/web/src/routes/_app.workspaces.$wsSlug.trash.tsx` — list of trashed forms; each row shows title, "deleted N days ago", "auto-deletes in M days", and per-row **Restore** + **Delete forever** (confirm dialog). Header has **Empty trash** (confirm). Empty state when no trashed forms.
- **Sidebar:** add `{ label: "Trash", to: "/workspaces/$wsSlug/trash", icon: Trash2 }` to `SIDEBAR_NAV_ITEMS` ([sidebar-nav-items.ts](apps/web/src/components/app/sidebar-nav-items.ts)).
- **Delete copy:** the dashboard form-delete `ConfirmDialog` copy changes from "permanently deletes the form and all its responses" → "moves this form to Trash. You can restore it for 30 days."
- **Hooks** (`features/forms/hooks.ts` or a new `features/trash/hooks.ts`): `useTrashedForms(workspaceId)`, `useRestoreForm(workspaceId)`, `usePurgeForm(workspaceId)`, `useEmptyTrash(workspaceId)`. On trash/restore/purge, invalidate both the forms list and the trash list query keys.

## Error / edge handling

- Restoring or purging a form that isn't trashed → `notFound` (not a silent success).
- Trashing an already-trashed form → no-op (leave original `deletedAt`, or refresh it — choose: leave it, so the 30-day clock isn't reset by a double action).
- A trashed form's slug stays reserved (uniqueSlug still sees it) so restore never collides.
- Public renderer for a trashed form's slug → same "form not found / unavailable" path as a missing form.
- Scheduler purge is idempotent and safe to run repeatedly.

## Testing

**API (vitest, `apps/api`):**
1. `deleteForm` sets `deletedAt` and the form disappears from `listForms` but appears in `listTrashedForms`.
2. A trashed form returns `notFound` from `getFormDetail`, `publishForm`, and public serving by slug.
3. `restoreForm` clears `deletedAt`; the form is back in `listForms` and editable.
4. `purgeForm` hard-deletes; row is gone; purging a non-trashed form is rejected.
5. Permissions: a `member` cannot trash, restore, or purge (`forbidden`).
6. `expiresAt` = `deletedAt` + 30 days.

**Playwright (`apps/web/trash-test.mjs`, mirroring the sidebar script):** log in → delete a form (leaves the grid) → open Trash (form present) → Restore (back in grid) → delete again → Delete forever (confirm) → gone from Trash.

## Build sequence (high level)

1. Schema column + migration.
2. Shared `TrashedFormDto` + `qk` key.
3. Service: `getFormForUser` guard, soft-delete `deleteForm`, `listForms` filter, new list/restore/purge/empty fns.
4. Exclusion guards on public/templates/digests/v1.
5. API routes + controllers.
6. Scheduler purge job.
7. Web: hooks, Trash route, sidebar item, delete-copy change.
8. Tests (vitest + Playwright), typecheck/build sweep.

## Out of scope (later)

Workspace Insights + Integrations rollups (Spec B). Archive-as-a-distinct-state. Response-level trash.
```
