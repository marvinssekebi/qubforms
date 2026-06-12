import { Router, type Router as ExpressRouter } from "express";
import { z } from "zod";
import {
  eventSchema,
  fieldViewsSchema,
  patchAnswersSchema,
  startResponseSchema,
  submitResponseSchema,
} from "@qub/shared";
import * as ctrl from "../controllers/public.controller";
import * as uploadCtrl from "../controllers/upload.controller";
import { validate } from "../http/validate";
import { asyncHandler } from "../http/async-handler";
import { publicIngestLimiter } from "../middleware/rate-limit";
import { uploadSingle } from "../middleware/upload";

export const publicRouter: ExpressRouter = Router();

const slugParams = z.object({ slug: z.string().min(1).max(80) });
const responseParams = z.object({ responseId: z.string().uuid() });

// Public template gallery (spec §4.3).
publicRouter.get("/templates", asyncHandler(ctrl.getTemplates));

// Reading the form is cheap and cacheable; not behind the ingest limiter.
publicRouter.get(
  "/forms/:slug",
  validate({ params: slugParams }),
  asyncHandler(ctrl.getForm),
);

// Writes (responses + analytics) are rate-limited to deter abuse (spec §6).
publicRouter.post(
  "/forms/:slug/responses",
  publicIngestLimiter,
  validate({ params: slugParams, body: startResponseSchema }),
  asyncHandler(ctrl.startResponse),
);
publicRouter.patch(
  "/responses/:responseId/answers",
  publicIngestLimiter,
  validate({ params: responseParams, body: patchAnswersSchema }),
  asyncHandler(ctrl.patchAnswers),
);
publicRouter.post(
  "/responses/:responseId/submit",
  publicIngestLimiter,
  validate({ params: responseParams, body: submitResponseSchema }),
  asyncHandler(ctrl.submitResponse),
);
publicRouter.post(
  "/forms/:slug/events",
  publicIngestLimiter,
  validate({ params: slugParams, body: eventSchema }),
  asyncHandler(ctrl.recordEvent),
);
publicRouter.post(
  "/responses/:responseId/field-views",
  publicIngestLimiter,
  validate({ params: responseParams, body: fieldViewsSchema }),
  asyncHandler(ctrl.recordFieldViews),
);

// Answer-file uploads for file_upload questions (real storage, spec §5.1).
publicRouter.post(
  "/uploads",
  publicIngestLimiter,
  uploadSingle,
  asyncHandler(uploadCtrl.publicUpload),
);
