import * as React from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { io, type Socket } from "socket.io-client";
import { qk, type ResponseRowDto, type ResponsesPageDto } from "@qub/shared";
import { toast } from "sonner";
import { resultsApi, type ResponseFilters } from "./api";

export function useInsights(formId: string) {
  return useQuery({
    queryKey: qk.insights(formId),
    queryFn: () => resultsApi.insights(formId),
  });
}

export function useSummary(formId: string) {
  return useQuery({
    queryKey: qk.summary(formId),
    queryFn: () => resultsApi.summary(formId),
  });
}

export function useResponses(formId: string, filters: ResponseFilters) {
  return useInfiniteQuery({
    queryKey: qk.responses(formId, filters),
    queryFn: ({ pageParam }) => resultsApi.responses(formId, filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useDeleteResponse(formId: string, filters: ResponseFilters) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (responseId: string) => resultsApi.deleteResponse(formId, responseId),
    onSuccess: (_v, responseId) => {
      qc.setQueryData<InfiniteData<ResponsesPageDto>>(qk.responses(formId, filters), (prev) =>
        prev
          ? {
              ...prev,
              pages: prev.pages.map((p) => ({
                ...p,
                total: Math.max(0, p.total - 1),
                rows: p.rows.filter((r) => r.id !== responseId),
              })),
            }
          : prev,
      );
      qc.invalidateQueries({ queryKey: qk.insights(formId) });
      qc.invalidateQueries({ queryKey: qk.summary(formId) });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/**
 * Live Results (spec §7): join the form's room and prepend new responses to the
 * infinite-query cache as they arrive, bumping insight/summary counters.
 */
export function useResultsLive(formId: string, filters: ResponseFilters) {
  const qc = useQueryClient();
  React.useEffect(() => {
    const socket: Socket = io({ transports: ["websocket", "polling"] });
    socket.on("connect", () => socket.emit("results:join", formId));
    socket.on("response:new", (row: ResponseRowDto) => {
      qc.setQueryData<InfiniteData<ResponsesPageDto>>(qk.responses(formId, filters), (prev) => {
        const first = prev?.pages[0];
        if (!prev || !first) return prev;
        // Skip the partial → completed flip if the row is already shown.
        if (prev.pages.some((p) => p.rows.some((r) => r.id === row.id))) return prev;
        const updatedFirst: ResponsesPageDto = {
          ...first,
          total: first.total + 1,
          rows: [row, ...first.rows],
        };
        return { ...prev, pages: [updatedFirst, ...prev.pages.slice(1)] };
      });
      qc.invalidateQueries({ queryKey: qk.insights(formId) });
      qc.invalidateQueries({ queryKey: qk.summary(formId) });
    });
    return () => {
      socket.emit("results:leave", formId);
      socket.disconnect();
    };
  }, [formId, filters, qc]);
}
