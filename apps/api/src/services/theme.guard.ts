import { notFound } from "../http/errors";

/**
 * Ensure a theme row exists and belongs to the given workspace. Built-in
 * gallery themes (`workspaceId === null`) and other workspaces' themes are
 * treated as not found, so they can never be edited or deleted. Pure (no DB)
 * so it can be unit-tested in isolation.
 */
export function assertOwnedTheme(
  row: { workspaceId: string | null } | undefined,
  workspaceId: string,
): asserts row {
  if (!row || row.workspaceId !== workspaceId) {
    throw notFound("Theme not found.");
  }
}
