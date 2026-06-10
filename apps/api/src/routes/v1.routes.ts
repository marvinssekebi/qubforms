import { Router, type Router as ExpressRouter } from "express";
import * as v1 from "../controllers/v1.controller";
import { requireApiKey } from "../middleware/apikey";
import { apiKeyLimiter } from "../middleware/rate-limit";
import { asyncHandler } from "../http/async-handler";

/** Public, API-key-authenticated REST surface (spec §5.5). */
export const v1Router: ExpressRouter = Router();

// Authenticate first (sets req.apiWorkspaceId), then rate-limit per key.
v1Router.use(requireApiKey);
v1Router.use(apiKeyLimiter);

v1Router.get("/forms", asyncHandler(v1.listFormsV1));
v1Router.get("/forms/:formId/responses", asyncHandler(v1.listResponsesV1));
