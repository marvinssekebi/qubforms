/** Days a trashed form is retained before the scheduler purges it. */
export const TRASH_RETENTION_DAYS = 30;

/** When a form trashed at `deletedAt` becomes eligible for permanent purge. */
export function trashExpiresAt(deletedAt: Date): Date {
  return new Date(deletedAt.getTime() + TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}
