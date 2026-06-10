import rateLimit from "express-rate-limit";
import type { Request } from "express";
import type { ApiErrorBody } from "@qub/shared";

const envelope: ApiErrorBody = {
  error: { code: "rate_limited", message: "Too many requests. Please slow down." },
};

const handler = (_req: unknown, res: { status: (n: number) => { json: (b: unknown) => void } }) =>
  res.status(429).json(envelope);

/** Generous default for general API traffic. */
export const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler,
});

/** Strict limiter for auth endpoints (login/signup/reset) — anti-bruteforce. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler,
});

/** Public ingest (form responses + analytics beacons). */
export const publicIngestLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler,
});

/**
 * Per-API-key limiter for the public REST surface (`/api/v1`, spec §5.5).
 * Keyed by the resolved workspace so each key gets its own budget instead of
 * sharing the IP-based pool — one noisy integration can't starve the rest.
 * Must run *after* `requireApiKey`, which sets `req.apiWorkspaceId`.
 */
export const apiKeyLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => req.apiWorkspaceId ?? "unauthenticated",
  handler,
});
