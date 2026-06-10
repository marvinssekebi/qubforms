import type { NextFunction, Request, Response } from "express";
import { ROLE_RANK, type MemberRole } from "@qub/shared";
import { getMembershipRole, findWorkspaceById } from "../services/workspace.service";
import { forbidden, notFound } from "../http/errors";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Resolved workspace context for the current request. */
      workspace?: { id: string; role: MemberRole };
    }
  }
}

/**
 * Resolve a `:workspaceId` route param to a workspace the caller belongs to,
 * attaching `{ id, role }`. The API enforces this independently of the client
 * (spec §4: "never trust the client").
 */
export function requireWorkspace(paramName = "workspaceId") {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const workspaceId = String(req.params[paramName]);
      const ws = await findWorkspaceById(workspaceId);
      if (!ws) return next(notFound("Workspace not found."));
      const role = await getMembershipRole(req.auth!.userId, workspaceId);
      if (!role) return next(forbidden("You're not a member of this workspace."));
      req.workspace = { id: workspaceId, role };
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Require at least `min` role in the already-resolved workspace context.
 * owner > admin > member (spec §5.4).
 */
export function requireRole(min: MemberRole) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const role = req.workspace?.role;
    if (!role || ROLE_RANK[role] < ROLE_RANK[min]) {
      return next(forbidden("You don't have permission to do that."));
    }
    next();
  };
}
