import type { Response } from "express";
import { REFRESH_COOKIE_NAME, REFRESH_TOKEN_TTL_SECONDS } from "@qub/shared";
import { env } from "../env";

/**
 * The refresh token lives in an httpOnly cookie (spec §2) so JS can't read it.
 * Scoped to the refresh/logout paths to limit where the browser sends it.
 */
export function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: REFRESH_TOKEN_TTL_SECONDS * 1000,
  });
}

export function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE_NAME, { path: "/api/auth" });
}
