import type {
  AnswerEntry,
  PublicFormResult,
  StartResponseInput,
  SubmitResponseInput,
  SubmitResponseResult,
} from "@qub/shared";

/**
 * Lean public API client (no auth, no refresh). Kept separate from the
 * authenticated client so the respondent bundle stays minimal (spec §5.2).
 */
const BASE = "/api/public";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    ...init,
  });
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => null)) as T;
  if (!res.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? (data as { error: { message: string } }).error.message
        : "Request failed.";
    throw new Error(message);
  }
  return data;
}

export const publicApi = {
  getForm: (slug: string) => req<PublicFormResult>(`/forms/${slug}`),
  start: (slug: string, body: StartResponseInput) =>
    req<{ responseId: string }>(`/forms/${slug}/responses`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  patch: (responseId: string, answers: AnswerEntry[]) =>
    req<void>(`/responses/${responseId}/answers`, {
      method: "PATCH",
      body: JSON.stringify({ answers }),
    }),
  submit: (responseId: string, body: SubmitResponseInput) =>
    req<SubmitResponseResult>(`/responses/${responseId}/submit`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  event: (slug: string, kind: "view" | "start" | "submit", deviceType?: string) =>
    req<void>(`/forms/${slug}/events`, {
      method: "POST",
      body: JSON.stringify({ kind, deviceType }),
    }).catch(() => undefined),
};
