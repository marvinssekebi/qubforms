# Trash / Archive Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make form deletion reversible — deleting moves a form to Trash (soft-delete), restorable for 30 days, then auto-purged.

**Architecture:** Add `forms.deletedAt`. Guard at the `getFormForUser` chokepoint (default rejects trashed forms; restore/purge opt in) plus explicit `isNull(deletedAt)` guards on the list/public queries that bypass it. New trash list/restore/purge/empty endpoints, a daily scheduler purge, a workspace-scoped Trash page, and a Trash sidebar item.

**Tech Stack:** Express 5 + Drizzle + Postgres (api), React 19 + TanStack Router/Query (web), node-cron, Playwright. Verification: `pnpm --filter @qub/api typecheck` + `pnpm --filter @qub/web typecheck` per task; vitest for the one pure helper; a `trash-test.mjs` Playwright run against the live stack (the API vitest suite is pure-unit only — no DB harness — so DB behavior is verified via Playwright, matching `sidebar-nav-test.mjs`).

**Conventions:**
- API single-form auth flows through `getFormForUser`; workspace routes use `requireRole("admin")` middleware + `req.workspace!.id`.
- Commit after each task. Run the migration with the DB up (`pnpm db:up` if needed).

---

## File Structure

**Modify (api):**
- `apps/api/src/db/schema/forms.ts` — add `deletedAt` column.
- `apps/api/src/services/forms/form.service.ts` — guard, soft-delete, list filter, new fns + a pure `trashExpiresAt` helper.
- `apps/api/src/services/public.service.ts` — `isNull(deletedAt)` on 3 lookups.
- `apps/api/src/services/template.service.ts` — `isNull(deletedAt)`.
- `apps/api/src/services/digest/digest.service.ts` — `isNull(deletedAt)` on 2 queries.
- `apps/api/src/controllers/v1.controller.ts` — `isNull(deletedAt)`.
- `apps/api/src/controllers/forms.controller.ts` — `restoreForm`, `purgeForm` handlers.
- `apps/api/src/controllers/workspace.controller.ts` — `listTrash`, `emptyTrash` handlers.
- `apps/api/src/routes/forms.routes.ts` — restore/permanent routes.
- `apps/api/src/routes/workspaces.routes.ts` — trash list/empty routes.
- `apps/api/src/services/scheduler.ts` — daily purge job.

**Create (api):**
- `apps/api/src/services/forms/trash.test.ts` — unit test for `trashExpiresAt`.

**Modify (shared):**
- `packages/shared/src/dto.ts` — `TrashedFormDto`.
- `packages/shared/src/query-keys.ts` — `trash` key.

**Modify (web):**
- `apps/web/src/features/forms/api.ts` — trash endpoints.
- `apps/web/src/features/forms/hooks.ts` — trash hooks.
- `apps/web/src/components/app/sidebar-nav-items.ts` — Trash nav item.
- `apps/web/src/routes/_app.workspaces.$wsSlug.index.tsx` — delete-confirm copy.

**Create (web):**
- `apps/web/src/routes/_app.workspaces.$wsSlug.trash.tsx` — Trash page.
- `apps/web/trash-test.mjs` — Playwright E2E.

---

### Task 1: Schema column + migration

**Files:**
- Modify: `apps/api/src/db/schema/forms.ts`

- [ ] **Step 1: Add the column**

In `apps/api/src/db/schema/forms.ts`, inside the `forms` table definition, after the `closeAt` line (around line 60), add:

```ts
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
```

- [ ] **Step 2: Generate the migration**

Run: `pnpm --filter @qub/api db:generate`
Expected: a new file under the drizzle migrations dir adding `deleted_at`. Inspect it to confirm it only adds the column (no destructive ops).

- [ ] **Step 3: Apply the migration**

Ensure Postgres is up (`pnpm db:up` if needed). Run: `pnpm --filter @qub/api db:migrate`
Expected: applies cleanly.

- [ ] **Step 4: Typecheck + commit**

Run: `pnpm --filter @qub/api typecheck`
Expected: PASS.

```bash
git add apps/api/src/db/schema/forms.ts apps/api/drizzle
git commit -m "feat(api): add forms.deletedAt for soft-delete"
```

---

### Task 2: Shared DTO + query key

**Files:**
- Modify: `packages/shared/src/dto.ts`
- Modify: `packages/shared/src/query-keys.ts`

- [ ] **Step 1: Add the DTO**

In `packages/shared/src/dto.ts`, after the `WorkspaceDetailDto` block (around line 76), add:

```ts
/** A soft-deleted form shown in the workspace Trash (Spec A). */
export interface TrashedFormDto {
  id: string;
  title: string;
  deletedAt: string; // ISO
  expiresAt: string; // ISO — deletedAt + 30 days
}
```

- [ ] **Step 2: Add the query key**

In `packages/shared/src/query-keys.ts`, after the `forms` line (line 17), add:

```ts
  trash: (wsId: string) => ["workspaces", wsId, "trash"] as const,
```

- [ ] **Step 3: Typecheck + commit**

Run: `pnpm --filter @qub/shared typecheck`
Expected: PASS.

```bash
git add packages/shared/src/dto.ts packages/shared/src/query-keys.ts
git commit -m "feat(shared): TrashedFormDto + trash query key"
```

---

### Task 3: Service layer — guard, soft-delete, list filter, new fns

**Files:**
- Modify: `apps/api/src/services/forms/form.service.ts`
- Create: `apps/api/src/services/forms/trash.test.ts`

- [ ] **Step 1: Add the pure helper + its test (TDD)**

Create `apps/api/src/services/forms/trash.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { trashExpiresAt } from "./trash-util";

describe("trashExpiresAt", () => {
  it("adds 30 days to the deletion time", () => {
    const deleted = new Date("2026-06-01T00:00:00.000Z");
    expect(trashExpiresAt(deleted).toISOString()).toBe("2026-07-01T00:00:00.000Z");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @qub/api test -- trash`
Expected: FAIL — cannot find `./trash-util`.

- [ ] **Step 3: Create the helper**

Create `apps/api/src/services/forms/trash-util.ts`:

```ts
/** Days a trashed form is retained before the scheduler purges it. */
export const TRASH_RETENTION_DAYS = 30;

/** When a form trashed at `deletedAt` becomes eligible for permanent purge. */
export function trashExpiresAt(deletedAt: Date): Date {
  return new Date(deletedAt.getTime() + TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @qub/api test -- trash`
Expected: PASS.

- [ ] **Step 5: Add the guard to `getFormForUser`**

In `apps/api/src/services/forms/form.service.ts`, change the signature and body of `getFormForUser` (lines 61-74). Add `isNull`/`isNotNull` to the drizzle import at the top (line 1 currently imports `and, eq, inArray, sql`):

```ts
import { and, eq, inArray, isNull, isNotNull, sql } from "drizzle-orm";
```

Replace the function:

```ts
/** Load a form and the caller's role in its workspace, or throw. */
export async function getFormForUser(
  userId: string,
  formId: string,
  minRole: MemberRole = "member",
  opts: { includeTrashed?: boolean } = {},
): Promise<{ form: FormRow; role: MemberRole }> {
  const form = await db.query.forms.findFirst({ where: eq(forms.id, formId) });
  if (!form) throw notFound("Form not found.");
  // Trashed forms are invisible to every normal operation; restore/purge opt in.
  if (form.deletedAt && !opts.includeTrashed) throw notFound("Form not found.");
  const role = await getMembershipRole(userId, form.workspaceId);
  if (!role) throw forbidden("You don't have access to this form.");
  if (ROLE_RANK[role] < ROLE_RANK[minRole]) {
    throw forbidden("You don't have permission to do that.");
  }
  return { form, role };
}
```

- [ ] **Step 6: Filter `listForms` + soft-delete `deleteForm` + add new fns**

In `listForms` (line 98-103), change the `.where`:

```ts
    .where(and(eq(forms.workspaceId, workspaceId), isNull(forms.deletedAt)))
```

Replace `deleteForm` (lines 268-272):

```ts
export async function deleteForm(userId: string, formId: string): Promise<void> {
  // admins+ can trash; the form moves to Trash (restorable for 30 days).
  await getFormForUser(userId, formId, "admin");
  await db.update(forms).set({ deletedAt: new Date() }).where(eq(forms.id, formId));
}

export async function listTrashedForms(workspaceId: string): Promise<TrashedFormDto[]> {
  const rows = await db
    .select({ id: forms.id, title: forms.title, deletedAt: forms.deletedAt })
    .from(forms)
    .where(and(eq(forms.workspaceId, workspaceId), isNotNull(forms.deletedAt)))
    .orderBy(sql`${forms.deletedAt} desc`);
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    deletedAt: r.deletedAt!.toISOString(),
    expiresAt: trashExpiresAt(r.deletedAt!).toISOString(),
  }));
}

export async function restoreForm(userId: string, formId: string): Promise<void> {
  const { form } = await getFormForUser(userId, formId, "admin", { includeTrashed: true });
  if (!form.deletedAt) throw notFound("Form is not in the trash.");
  await db.update(forms).set({ deletedAt: null, updatedAt: new Date() }).where(eq(forms.id, formId));
}

export async function purgeForm(userId: string, formId: string): Promise<void> {
  const { form } = await getFormForUser(userId, formId, "admin", { includeTrashed: true });
  if (!form.deletedAt) throw notFound("Form is not in the trash.");
  await db.delete(forms).where(eq(forms.id, formId)); // hard delete; cascades
}

export async function emptyTrash(workspaceId: string): Promise<void> {
  await db.delete(forms).where(and(eq(forms.workspaceId, workspaceId), isNotNull(forms.deletedAt)));
}
```

Add `TrashedFormDto` to the `@qub/shared` import block (lines 2-13) and `notFound` is already imported.

- [ ] **Step 7: Typecheck + commit**

Run: `pnpm --filter @qub/api typecheck && pnpm --filter @qub/api test -- trash`
Expected: PASS both.

```bash
git add apps/api/src/services/forms/form.service.ts apps/api/src/services/forms/trash-util.ts apps/api/src/services/forms/trash.test.ts
git commit -m "feat(api): soft-delete forms + trash list/restore/purge/empty"
```

---

### Task 4: Exclusion guards on bypass queries

**Files:**
- Modify: `apps/api/src/services/public.service.ts`
- Modify: `apps/api/src/services/template.service.ts`
- Modify: `apps/api/src/services/digest/digest.service.ts`
- Modify: `apps/api/src/controllers/v1.controller.ts`

- [ ] **Step 1: public.service.ts (3 lookups)**

Ensure `isNull` is imported from `drizzle-orm` in this file. For the slug lookup at line 45:

```ts
  const form = await db.query.forms.findFirst({
    where: and(eq(forms.slug, slug), isNull(forms.deletedAt)),
  });
```

For the by-id lookup at line 198 (response → form):

```ts
  const form = await db.query.forms.findFirst({
    where: and(eq(forms.id, response.formId), isNull(forms.deletedAt)),
  });
```

For the lookup at line 329, add `isNull(forms.deletedAt)` to its existing `where` via `and(...)`. Read the current `where` there and wrap it: `where: and(<existing condition>, isNull(forms.deletedAt))`.

- [ ] **Step 2: template.service.ts**

At the `.from(forms)` query (line 13), add `isNull(forms.deletedAt)` to the `.where(...)` using `and(...)`. Import `isNull`/`and` if not present.

- [ ] **Step 3: digest.service.ts (2 queries)**

At lines 92 and 177, add `isNull(forms.deletedAt)` to each `.where(...)` via `and(...)`. Import `isNull` if not present. (Don't email digests for trashed forms.)

- [ ] **Step 4: v1.controller.ts**

At the form lookup (line 19), add `isNull(forms.deletedAt)` to the `where` via `and(...)`. Import `isNull`/`and` if not present.

- [ ] **Step 5: Typecheck + commit**

Run: `pnpm --filter @qub/api typecheck`
Expected: PASS.

```bash
git add apps/api/src/services/public.service.ts apps/api/src/services/template.service.ts apps/api/src/services/digest/digest.service.ts apps/api/src/controllers/v1.controller.ts
git commit -m "feat(api): hide trashed forms from public/templates/digests/v1"
```

---

### Task 5: Controllers + routes

**Files:**
- Modify: `apps/api/src/controllers/forms.controller.ts`
- Modify: `apps/api/src/controllers/workspace.controller.ts`
- Modify: `apps/api/src/routes/forms.routes.ts`
- Modify: `apps/api/src/routes/workspaces.routes.ts`

- [ ] **Step 1: forms.controller.ts — restore + purge**

After `deleteForm` (line 36) add:

```ts
export async function restoreForm(req: Request, res: Response) {
  await formService.restoreForm(req.auth!.userId, String(req.params.formId));
  res.status(204).end();
}

export async function purgeForm(req: Request, res: Response) {
  await formService.purgeForm(req.auth!.userId, String(req.params.formId));
  res.status(204).end();
}
```

- [ ] **Step 2: workspace.controller.ts — listTrash + emptyTrash**

Add two handlers (match the file's existing import of `formService` or import it). Open `apps/api/src/controllers/workspace.controller.ts`, add at the top if missing: `import * as formService from "../services/forms/form.service";`. Then add:

```ts
export async function listTrash(req: Request, res: Response) {
  const forms = await formService.listTrashedForms(req.workspace!.id);
  res.json({ forms });
}

export async function emptyTrash(req: Request, res: Response) {
  await formService.emptyTrash(req.workspace!.id);
  res.status(204).end();
}
```

- [ ] **Step 3: forms.routes.ts — restore + permanent**

After the delete route (line 49) add:

```ts
formsRouter.post("/:formId/restore", validate({ params: formParams }), asyncHandler(forms.restoreForm));
formsRouter.delete(
  "/:formId/permanent",
  validate({ params: formParams }),
  asyncHandler(forms.purgeForm),
);
```

- [ ] **Step 4: workspaces.routes.ts — trash list + empty**

After the forms routes (line 31) add (import `ws` controller is already imported as `* as ws`):

```ts
workspacesRouter.get("/:workspaceId/trash", asyncHandler(ws.listTrash));
workspacesRouter.delete(
  "/:workspaceId/trash",
  requireRole("admin"),
  asyncHandler(ws.emptyTrash),
);
```

- [ ] **Step 5: Typecheck + commit**

Run: `pnpm --filter @qub/api typecheck`
Expected: PASS.

```bash
git add apps/api/src/controllers/forms.controller.ts apps/api/src/controllers/workspace.controller.ts apps/api/src/routes/forms.routes.ts apps/api/src/routes/workspaces.routes.ts
git commit -m "feat(api): trash/restore/purge/empty endpoints"
```

---

### Task 6: Scheduler purge job

**Files:**
- Modify: `apps/api/src/services/scheduler.ts`

- [ ] **Step 1: Add the purge function + cron entry**

In `apps/api/src/services/scheduler.ts`, add `lt` to the drizzle import (currently `and, eq, isNotNull, lte`):

```ts
import { and, eq, isNotNull, lte, lt } from "drizzle-orm";
```

Add a function beside `closeScheduledForms`:

```ts
/** Permanently delete forms that have been in the trash longer than 30 days. */
async function purgeExpiredTrash(): Promise<void> {
  const purged = await db
    .delete(forms)
    .where(and(isNotNull(forms.deletedAt), lt(forms.deletedAt, daysAgo(30))))
    .returning({ id: forms.id });
  if (purged.length > 0) logger.info({ count: purged.length }, "purged expired trashed forms");
}
```

In `startScheduler`, alongside the daily partial cleanup (line 39), add another daily job:

```ts
  // Purge expired trashed forms — daily at 03:30.
  cron.schedule("30 3 * * *", () => {
    void purgeExpiredTrash().catch((err) => logger.error({ err }, "trash purge job failed"));
  });
```

Update the final log line to mention trash purge.

- [ ] **Step 2: Typecheck + commit**

Run: `pnpm --filter @qub/api typecheck`
Expected: PASS.

```bash
git add apps/api/src/services/scheduler.ts
git commit -m "feat(api): daily purge of expired trashed forms"
```

---

### Task 7: Web data layer (api + hooks)

**Files:**
- Modify: `apps/web/src/features/forms/api.ts`
- Modify: `apps/web/src/features/forms/hooks.ts`

- [ ] **Step 1: api.ts — trash endpoints**

Add `TrashedFormDto` to the type import block, then add to the `formsApi` object (after `remove`, line 44):

```ts
  trash: (workspaceId: string) =>
    api.get<{ forms: TrashedFormDto[] }>(`/workspaces/${workspaceId}/trash`).then((r) => r.forms),
  restore: (formId: string) => api.post<void>(`/forms/${formId}/restore`),
  purge: (formId: string) => api.delete<void>(`/forms/${formId}/permanent`),
  emptyTrash: (workspaceId: string) => api.delete<void>(`/workspaces/${workspaceId}/trash`),
```

- [ ] **Step 2: hooks.ts — trash hooks**

Add `TrashedFormDto` is not needed in hooks; just `qk`. After `useDeleteForm` (line 108) add:

```ts
export function useTrashedForms(workspaceId: string) {
  return useQuery({
    queryKey: qk.trash(workspaceId),
    queryFn: () => formsApi.trash(workspaceId),
  });
}

export function useRestoreForm(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formId: string) => formsApi.restore(formId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.trash(workspaceId) });
      qc.invalidateQueries({ queryKey: qk.forms(workspaceId) });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function usePurgeForm(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formId: string) => formsApi.purge(formId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.trash(workspaceId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useEmptyTrash(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => formsApi.emptyTrash(workspaceId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.trash(workspaceId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}
```

Also update `useDeleteForm` to invalidate the trash list too, so a deleted form appears in Trash immediately:

```ts
export function useDeleteForm(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formId: string) => formsApi.remove(formId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.forms(workspaceId) });
      qc.invalidateQueries({ queryKey: qk.trash(workspaceId) });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
```

- [ ] **Step 3: Typecheck + commit**

Run: `pnpm --filter @qub/web typecheck`
Expected: PASS.

```bash
git add apps/web/src/features/forms/api.ts apps/web/src/features/forms/hooks.ts
git commit -m "feat(web): trash api + hooks"
```

---

### Task 8: Trash page + sidebar item + delete-copy

**Files:**
- Create: `apps/web/src/routes/_app.workspaces.$wsSlug.trash.tsx`
- Modify: `apps/web/src/components/app/sidebar-nav-items.ts`
- Modify: `apps/web/src/routes/_app.workspaces.$wsSlug.index.tsx`

- [ ] **Step 1: Add the Trash nav item**

In `apps/web/src/components/app/sidebar-nav-items.ts`, add `Trash2` to the lucide import, add `"/workspaces/$wsSlug/trash"` to the `NavItem.to` union, and append to `SIDEBAR_NAV_ITEMS`:

```ts
  { label: "Trash", to: "/workspaces/$wsSlug/trash", icon: Trash2 },
```

- [ ] **Step 2: Create the Trash route**

Create `apps/web/src/routes/_app.workspaces.$wsSlug.trash.tsx`:

```tsx
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw, Trash2 } from "lucide-react";
import type { TrashedFormDto } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { useTrashedForms, useRestoreForm, usePurgeForm, useEmptyTrash } from "@/features/forms/hooks";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/trash")({
  component: TrashPage,
});

function daysLeft(expiresAt: string): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 86_400_000));
}

function TrashPage() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();
  const wsId = session?.workspaces.find((w) => w.slug === wsSlug)?.id ?? "";
  const { data: forms, isLoading } = useTrashedForms(wsId);
  const restore = useRestoreForm(wsId);
  const purge = usePurgeForm(wsId);
  const emptyTrash = useEmptyTrash(wsId);

  const [toPurge, setToPurge] = React.useState<TrashedFormDto | null>(null);
  const [confirmEmpty, setConfirmEmpty] = React.useState(false);

  if (!session) return null;

  const list = forms ?? [];

  return (
    <>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Trash</h1>
          <p className="mt-2 text-sm text-muted">Deleted forms are kept for 30 days, then permanently removed.</p>
        </div>
        {list.length > 0 ? (
          <Button variant="outline" size="sm" className="text-red-600" onClick={() => setConfirmEmpty(true)}>
            Empty trash
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : list.length === 0 ? (
        <p className="rounded-card border border-dashed border-line bg-surface/70 px-5 py-12 text-center text-sm text-muted">
          Trash is empty.
        </p>
      ) : (
        <div className="divide-y divide-line rounded-card border border-line bg-surface">
          {list.map((f) => (
            <div key={f.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{f.title}</p>
                <p className="text-xs text-muted">Auto-deletes in {daysLeft(f.expiresAt)} days</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => restore.mutate(f.id)} disabled={restore.isPending}>
                <RotateCcw className="h-4 w-4" /> Restore
              </Button>
              <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setToPurge(f)}>
                <Trash2 className="h-4 w-4" /> Delete forever
              </Button>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!toPurge}
        destructive
        title={`Permanently delete "${toPurge?.title}"?`}
        description="This permanently deletes the form and all its responses. This cannot be undone."
        confirmLabel="Delete forever"
        onCancel={() => setToPurge(null)}
        onConfirm={() => {
          if (toPurge) purge.mutate(toPurge.id);
          setToPurge(null);
        }}
      />

      <ConfirmDialog
        open={confirmEmpty}
        destructive
        title="Empty the trash?"
        description="This permanently deletes every form in the trash and all their responses. This cannot be undone."
        confirmLabel="Empty trash"
        onCancel={() => setConfirmEmpty(false)}
        onConfirm={() => {
          emptyTrash.mutate();
          setConfirmEmpty(false);
        }}
      />
    </>
  );
}
```

- [ ] **Step 3: Update the dashboard delete-confirm copy**

In `apps/web/src/routes/_app.workspaces.$wsSlug.index.tsx`, find the `ConfirmDialog` for `toDelete` and change its `description` and `confirmLabel`:

```tsx
        description="This moves the form to Trash. You can restore it for 30 days."
        confirmLabel="Move to Trash"
```

(The `title` `Delete "..."?` can stay.)

- [ ] **Step 4: Typecheck + commit**

Run: `pnpm --filter @qub/web typecheck`
Expected: PASS (regenerates the route tree to include `/workspaces/$wsSlug/trash`).

```bash
git add apps/web/src/routes/_app.workspaces.$wsSlug.trash.tsx apps/web/src/components/app/sidebar-nav-items.ts apps/web/src/routes/_app.workspaces.$wsSlug.index.tsx apps/web/src/routeTree.gen.ts
git commit -m "feat(web): Trash page + sidebar item + soft-delete copy"
```

---

### Task 9: Playwright E2E

**Files:**
- Create: `apps/web/trash-test.mjs`

- [ ] **Step 1: Write the script**

Create `apps/web/trash-test.mjs` (mirrors `sidebar-nav-test.mjs`). It creates a fresh form so the run is repeatable, trashes it, restores it, trashes again, and deletes forever.

```js
import { chromium } from "playwright";

const BASE = "http://localhost:5173";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

try {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill("#email", "admin1@qubforms.test");
  await page.fill("#password", "QubForms123");
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/workspaces\//, { timeout: 10000 }).catch(() => {});
  check("login", /\/workspaces\//.test(page.url()), page.url());

  const wsUrl = page.url().split("?")[0].replace(/\/$/, "");

  // Create a throwaway form to trash.
  await page.getByRole("button", { name: /create a form/i }).first().click();
  await page.waitForURL(/\/form\/.+\/create/, { timeout: 10000 });
  const formId = page.url().match(/\/form\/([^/]+)\/create/)?.[1] ?? "";
  check("created form", !!formId, formId);

  // Back to the dashboard, delete (→ trash).
  await page.goto(wsUrl, { waitUntil: "networkidle" });
  await page.locator('[aria-label="Form actions"]').first().click();
  await page.getByRole("button", { name: /^delete$/i }).first().click();
  await page.getByRole("button", { name: /move to trash/i }).click();
  await page.waitForTimeout(500);

  // Open Trash; the form should be there.
  await page.locator('[data-testid="nav-trash"]').click();
  await page.waitForURL(/\/trash/, { timeout: 8000 });
  await page.getByRole("heading", { name: /trash/i }).first().waitFor({ state: "visible" });
  const restoreBtn = page.getByRole("button", { name: /restore/i }).first();
  check("form in trash", (await restoreBtn.count()) > 0);

  // Restore → it leaves the trash list.
  await restoreBtn.click();
  await page.waitForTimeout(600);
  check("restore empties row", (await page.getByRole("button", { name: /restore/i }).count()) === 0);

  // Delete it again from the dashboard, then delete forever from trash.
  await page.goto(wsUrl, { waitUntil: "networkidle" });
  await page.locator('[aria-label="Form actions"]').first().click();
  await page.getByRole("button", { name: /^delete$/i }).first().click();
  await page.getByRole("button", { name: /move to trash/i }).click();
  await page.waitForTimeout(500);
  await page.locator('[data-testid="nav-trash"]').click();
  await page.waitForURL(/\/trash/, { timeout: 8000 });
  await page.getByRole("button", { name: /delete forever/i }).first().click();
  await page.getByRole("button", { name: /delete forever/i }).last().click(); // confirm dialog
  await page.waitForTimeout(600);
  check("purged from trash", (await page.getByRole("button", { name: /restore/i }).count()) === 0);
} catch (e) {
  check("script completed", false, e.message);
  await page.screenshot({ path: "trash-error.png" }).catch(() => {});
} finally {
  if (errors.length) { console.log("\n--- page errors ---"); errors.slice(0, 10).forEach((e) => console.log("  " + e)); }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n=== ${results.length - failed}/${results.length} passed ===`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
```

- [ ] **Step 2: Run it (dev servers must be up)**

With `pnpm dev` running (web on 5173, api up, DB seeded), run: `node apps/web/trash-test.mjs`
Expected: `=== N/N passed ===`, exit 0. If a selector misses (e.g., the actions menu label), adjust to match the dashboard's actual `aria-label`s before committing.

- [ ] **Step 3: Commit**

```bash
git add apps/web/trash-test.mjs
git commit -m "test(web): Playwright E2E for Trash"
```

---

### Task 10: Full sweep

**Files:** none.

- [ ] **Step 1: Typecheck + build + api tests**

Run: `pnpm -r typecheck && pnpm --filter @qub/web build && pnpm --filter @qub/api test`
Expected: all PASS.

- [ ] **Step 2: Manual smoke (optional)**

With `pnpm dev`: delete a form → confirm it leaves the grid and appears in Trash → restore → delete forever. Confirm a trashed form's public link 404s.

- [ ] **Step 3: Final commit (if fixups)**

```bash
git add -A
git commit -m "chore: trash feature sweep green"
```

---

## Self-Review

**Spec coverage:**
- `forms.deletedAt` migration → Task 1 ✓
- `getFormForUser` chokepoint guard + `includeTrashed` → Task 3 ✓
- soft-delete `deleteForm`, `listForms` filter, list/restore/purge/empty → Task 3 ✓
- exclusion guards (public ×3, templates, digests ×2, v1) → Task 4 ✓
- endpoints (trash list, restore, permanent, empty) → Task 5 ✓
- 30-day scheduler purge → Task 6 ✓
- TrashedFormDto + qk → Task 2 ✓
- web hooks, Trash route, sidebar item, delete copy → Tasks 7, 8 ✓
- tests (pure helper unit + Playwright) → Tasks 3, 9 ✓

**Placeholder scan:** none. The only "read the current `where` and wrap it" instructions (Task 4 steps 1/2/4) are precise edits against cited line numbers, not vague directives.

**Type consistency:** `TrashedFormDto` fields (`id/title/deletedAt/expiresAt`) are produced identically in `listTrashedForms` (Task 3) and consumed in the Trash page (Task 8). `trashExpiresAt` defined in Task 3 used only there. `qk.trash(wsId)` defined in Task 2, used in Task 7. Endpoint paths match between routes (Task 5) and api.ts (Task 7): `/forms/:id/restore`, `/forms/:id/permanent`, `/workspaces/:id/trash`.

**Permissions:** trash/restore/purge enforced in-service via `getFormForUser(..., "admin", ...)`; empty-trash via `requireRole("admin")` route middleware; trash *list* is member+ (read-only) — matches spec.
```
