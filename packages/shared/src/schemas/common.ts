import { z } from "zod";

/** Reusable primitives for request validation. */

export const uuidSchema = z.string().uuid();

/** URL/path slug: lowercase alphanumeric + hyphens. */
export const slugSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug.");

/** Cursor-based pagination query (spec §6 results endpoints). */
export const cursorPaginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export type CursorPagination = z.infer<typeof cursorPaginationSchema>;

export interface Paginated<T> {
  items: T[];
  nextCursor: string | null;
}
