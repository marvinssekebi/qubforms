import { Router, type Router as ExpressRouter } from "express";
import { z } from "zod";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
} from "@qub/shared";
import * as ctrl from "../controllers/auth.controller";
import { validate } from "../http/validate";
import { asyncHandler } from "../http/async-handler";
import { authLimiter } from "../middleware/rate-limit";

export const authRouter: ExpressRouter = Router();

authRouter.post(
  "/signup",
  authLimiter,
  validate({ body: signupSchema }),
  asyncHandler(ctrl.signup),
);
authRouter.post(
  "/login",
  authLimiter,
  validate({ body: loginSchema }),
  asyncHandler(ctrl.login),
);
authRouter.post("/refresh", asyncHandler(ctrl.refresh));
authRouter.post("/logout", asyncHandler(ctrl.logout));
authRouter.post(
  "/forgot-password",
  authLimiter,
  validate({ body: forgotPasswordSchema }),
  asyncHandler(ctrl.forgotPassword),
);
authRouter.post(
  "/reset-password",
  authLimiter,
  validate({ body: resetPasswordSchema }),
  asyncHandler(ctrl.resetPassword),
);
authRouter.get(
  "/verify-email/:token",
  validate({ params: z.object({ token: z.string().min(1) }) }),
  asyncHandler(ctrl.verifyEmail),
);
