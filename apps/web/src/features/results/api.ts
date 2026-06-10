import type {
  InsightsDto,
  ResponseRowDto,
  ResponsesPageDto,
  ResponsesQuery,
  SummaryDto,
} from "@qub/shared";
import { api } from "@/lib/api";
import { getAccessToken } from "@/lib/api";

type ResponseFilters = Pick<ResponsesQuery, "status" | "from" | "to">;

function buildQuery(filters: ResponseFilters, cursor?: string, limit = 25): string {
  const params = new URLSearchParams();
  params.set("limit", String(limit));
  if (filters.status && filters.status !== "all") params.set("status", filters.status);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (cursor) params.set("cursor", cursor);
  return params.toString();
}

export const resultsApi = {
  insights: (formId: string) => api.get<InsightsDto>(`/forms/${formId}/insights`),
  summary: (formId: string) => api.get<SummaryDto>(`/forms/${formId}/summary`),
  responses: (formId: string, filters: ResponseFilters, cursor?: string) =>
    api.get<ResponsesPageDto>(`/forms/${formId}/responses?${buildQuery(filters, cursor)}`),
  response: (formId: string, responseId: string) =>
    api.get<ResponseRowDto>(`/forms/${formId}/responses/${responseId}`),
  deleteResponse: (formId: string, responseId: string) =>
    api.delete<void>(`/forms/${formId}/responses/${responseId}`),

  /** Download the server-streamed CSV export as a file (spec §4.7). */
  async downloadCsv(formId: string, title: string): Promise<void> {
    const res = await fetch(`/api/forms/${formId}/export.csv`, {
      headers: getAccessToken() ? { Authorization: `Bearer ${getAccessToken()}` } : {},
      credentials: "include",
    });
    if (!res.ok) throw new Error("Export failed.");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title || "responses"}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

export type { ResponseFilters };
