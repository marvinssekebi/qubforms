import * as React from "react";
import type { AnswerEntry, AnswerValue, PublicFormDto } from "@qub/shared";
import type { FormFlowHandlers } from "@/renderer/FormFlow";
import { publicApi } from "./api";

function deviceType(): "desktop" | "mobile" | "tablet" {
  const ua = navigator.userAgent;
  if (/tablet|ipad/i.test(ua)) return "tablet";
  if (/mobile|android|iphone/i.test(ua)) return "mobile";
  return "desktop";
}

function readHiddenFields(names: string[]): Record<string, string> {
  const params = new URLSearchParams(window.location.search);
  const out: Record<string, string> = {};
  for (const name of names) {
    const v = params.get(name);
    if (v != null) out[name] = v;
  }
  return out;
}

/**
 * Drives the partial → complete response lifecycle for a live form (spec §5.2):
 * fires analytics beacons, creates the partial response on first interaction,
 * debounces answer PATCHes, and finalizes on submit. Returns no-op handlers in
 * preview mode so nothing is recorded.
 */
export function useResponsePipeline(
  form: PublicFormDto,
  mode: "live" | "preview",
): FormFlowHandlers {
  const responseId = React.useRef<string | null>(null);
  const starting = React.useRef<Promise<string> | null>(null);
  const buffer = React.useRef<Map<string, AnswerValue | null>>(new Map());
  const flushTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const storageKey = `qubforms:response:${form.slug}`;

  const reachBuffer = React.useRef<Set<string>>(new Set());
  const reachTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flushReach = React.useCallback(() => {
    const id = responseId.current;
    if (!id || reachBuffer.current.size === 0) return; // keep buffer until a response exists
    const refs = [...reachBuffer.current];
    reachBuffer.current.clear();
    publicApi.fieldViewsBeacon(id, refs);
  }, []);

  // `view` beacon once on mount (live only).
  React.useEffect(() => {
    if (mode !== "live") return;
    publicApi.event(form.slug, "view", deviceType());
    if (form.settings.allowMultipleSubmissionsPerDevice) {
      // Resume an in-progress response if we have a token.
      const saved = localStorage.getItem(storageKey);
      if (saved) responseId.current = saved;
    }
    const onHide = () => {
      if (document.visibilityState === "hidden") flushReach();
    };
    window.addEventListener("pagehide", flushReach);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", flushReach);
      document.removeEventListener("visibilitychange", onHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ensureResponse = React.useCallback(async (): Promise<string> => {
    if (responseId.current) return responseId.current;
    if (!starting.current) {
      starting.current = publicApi
        .start(form.slug, {
          hiddenFields: readHiddenFields(form.hiddenFields),
          metadata: { deviceType: deviceType() },
        })
        .then(({ responseId: id }) => {
          responseId.current = id;
          localStorage.setItem(storageKey, id);
          publicApi.event(form.slug, "start", deviceType());
          flushReach();
          return id;
        });
    }
    return starting.current;
  }, [form.slug, form.hiddenFields, storageKey, flushReach]);

  const flush = React.useCallback(async () => {
    if (buffer.current.size === 0) return;
    const id = await ensureResponse();
    const entries: AnswerEntry[] = [];
    for (const [fieldRef, value] of buffer.current) {
      if (value != null) entries.push({ fieldRef, value });
    }
    buffer.current.clear();
    if (entries.length > 0) await publicApi.patch(id, entries).catch(() => undefined);
  }, [ensureResponse]);

  if (mode === "preview") {
    return {};
  }

  return {
    onStart: () => void ensureResponse(),
    onSaveAnswer: (fieldRef, value) => {
      buffer.current.set(fieldRef, value);
      clearTimeout(flushTimer.current);
      flushTimer.current = setTimeout(() => void flush(), 800);
    },
    onReach: (fieldRef: string) => {
      reachBuffer.current.add(fieldRef);
      clearTimeout(reachTimer.current);
      reachTimer.current = setTimeout(() => flushReach(), 1500);
    },
    onSubmit: async (answers) => {
      clearTimeout(flushTimer.current);
      const id = await ensureResponse();
      await publicApi.patch(id, answers).catch(() => undefined);
      const result = await publicApi.submit(id, { answers });
      localStorage.removeItem(storageKey);
      responseId.current = null;
      return result;
    },
  };
}
