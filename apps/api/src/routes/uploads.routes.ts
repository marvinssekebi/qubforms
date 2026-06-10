import { Router, type Router as ExpressRouter } from "express";
import * as ctrl from "../controllers/upload.controller";
import { requireAuth } from "../middleware/auth";
import { uploadSingle } from "../middleware/upload";
import { asyncHandler } from "../http/async-handler";

export const uploadsRouter: ExpressRouter = Router();

// Authenticated uploads (avatar, theme background, field attachment).
uploadsRouter.post("/", requireAuth, uploadSingle, asyncHandler(ctrl.authedUpload));
