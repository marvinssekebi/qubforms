import { Router, type Router as ExpressRouter } from "express";
import * as ws from "../controllers/workspace.controller";
import { requireAuth } from "../middleware/auth";
import { asyncHandler } from "../http/async-handler";

export const invitesRouter: ExpressRouter = Router();

// Public preview of an invite (shown on the accept page before sign-in).
invitesRouter.get("/:token", asyncHandler(ws.previewInvite));

// Accepting requires the invited user to be signed in.
invitesRouter.post("/:token/accept", requireAuth, asyncHandler(ws.acceptInvite));
