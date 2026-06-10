import type { AuthSession } from "@qub/shared";

/** Where to send a user after authenticating: their first workspace dashboard. */
export function landingForSession(session: AuthSession): string {
  const ws = session.workspaces[0];
  return ws ? `/workspaces/${ws.slug}` : "/";
}
