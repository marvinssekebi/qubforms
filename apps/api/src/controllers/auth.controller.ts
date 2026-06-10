import type { Request, Response } from "express";
import { REFRESH_COOKIE_NAME } from "@qub/shared";
import * as authService from "../services/auth.service";
import { setRefreshCookie, clearRefreshCookie } from "../http/cookies";

function ctxOf(req: Request) {
  return { userAgent: req.headers["user-agent"], ip: req.ip };
}

export async function signup(req: Request, res: Response) {
  const { auth, refreshToken } = await authService.signup(req.body, ctxOf(req));
  setRefreshCookie(res, refreshToken);
  res.status(201).json(auth);
}

export async function login(req: Request, res: Response) {
  const { auth, refreshToken } = await authService.login(req.body, ctxOf(req));
  setRefreshCookie(res, refreshToken);
  res.json(auth);
}

export async function refresh(req: Request, res: Response) {
  const token = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  const { auth, refreshToken } = await authService.refresh(token ?? "", ctxOf(req));
  setRefreshCookie(res, refreshToken);
  res.json(auth);
}

export async function logout(req: Request, res: Response) {
  await authService.logout(req.cookies?.[REFRESH_COOKIE_NAME]);
  clearRefreshCookie(res);
  res.status(204).end();
}

export async function forgotPassword(req: Request, res: Response) {
  await authService.forgotPassword(req.body.email);
  // Always 200 to avoid account enumeration.
  res.json({ ok: true });
}

export async function resetPassword(req: Request, res: Response) {
  await authService.resetPassword(req.body.token, req.body.password);
  res.json({ ok: true });
}

export async function verifyEmail(req: Request, res: Response) {
  await authService.verifyEmail(String(req.params.token));
  res.json({ ok: true });
}

export async function me(req: Request, res: Response) {
  const auth = await authService.getAuthSession(
    req.auth!.userId,
    req.auth!.accessToken,
  );
  res.json(auth);
}
