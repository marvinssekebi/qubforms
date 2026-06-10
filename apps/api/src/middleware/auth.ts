import type { NextFunction, Request, Response } from "express";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db/client";
import { sessions } from "../db/schema/index";
import { verifyAccessToken } from "../lib/jwt";
import { unauthorized } from "../http/errors";

export interface AuthContext {
  userId: string;
  sessionId: string;
  accessToken: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

function bearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return null;
}

/**
 * Require a valid, non-revoked session. The access token is short-lived (15m)
 * and stateless, but we still confirm the referenced session row hasn't been
 * revoked — so logout / password-reset revocation takes effect immediately.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = bearer(req);
  if (!token) return next(unauthorized());
  try {
    const claims = await verifyAccessToken(token);
    const session = await db.query.sessions.findFirst({
      where: and(eq(sessions.id, claims.sid), isNull(sessions.revokedAt)),
    });
    if (!session || session.expiresAt.getTime() < Date.now()) {
      return next(unauthorized("Session expired. Please sign in again."));
    }
    req.auth = { userId: claims.sub, sessionId: claims.sid, accessToken: token };
    next();
  } catch {
    next(unauthorized("Invalid or expired token."));
  }
}
