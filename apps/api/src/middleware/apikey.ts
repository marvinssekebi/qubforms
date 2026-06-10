import type { NextFunction, Request, Response } from "express";
import { resolveApiKey } from "../services/apikey.service";
import { unauthorized } from "../http/errors";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Workspace resolved from a public API key (spec §5.5 `/api/v1`). */
      apiWorkspaceId?: string;
    }
  }
}

/**
 * Authenticate the public REST API by Bearer key (spec §5.5). Distinct from the
 * JWT session auth used by the creator app.
 */
export async function requireApiKey(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;
    if (!token) return next(unauthorized("Missing API key."));
    const resolved = await resolveApiKey(token);
    if (!resolved) return next(unauthorized("Invalid API key."));
    req.apiWorkspaceId = resolved.workspaceId;
    next();
  } catch (err) {
    next(err);
  }
}
