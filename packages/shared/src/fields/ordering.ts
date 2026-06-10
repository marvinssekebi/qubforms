import { generateKeyBetween, generateNKeysBetween } from "fractional-indexing";

/**
 * Fractional-index ordering for fields (spec §3 fields.position, §5.3).
 *
 * Positions are short strings ordered lexicographically. Inserting between two
 * neighbours only writes one row's position — no renumbering of siblings.
 */

/** Key for appending after the last item (pass the current last position). */
export function positionAfter(last: string | null): string {
  return generateKeyBetween(last, null);
}

/** Key for inserting before the first item. */
export function positionBefore(first: string | null): string {
  return generateKeyBetween(null, first);
}

/** Key strictly between two existing positions. */
export function positionBetween(a: string | null, b: string | null): string {
  return generateKeyBetween(a, b);
}

/** N evenly spaced keys between two bounds (used when seeding a form). */
export function positionsBetween(
  a: string | null,
  b: string | null,
  n: number,
): string[] {
  return generateNKeysBetween(a, b, n);
}

/** Sort any positioned records by their fractional-index position. */
export function byPosition<T extends { position: string }>(items: T[]): T[] {
  return [...items].sort((x, y) => (x.position < y.position ? -1 : x.position > y.position ? 1 : 0));
}
