import { Router, type Router as ExpressRouter } from "express";
import { changePasswordSchema, updateMeSchema } from "@qub/shared";
import * as authCtrl from "../controllers/auth.controller";
import * as authService from "../services/auth.service";
import { requireAuth } from "../middleware/auth";
import { validate } from "../http/validate";
import { asyncHandler } from "../http/async-handler";
import { clearRefreshCookie } from "../http/cookies";

export const meRouter: ExpressRouter = Router();

meRouter.use(requireAuth);

meRouter.get("/", asyncHandler(authCtrl.me));

meRouter.patch(
  "/",
  validate({ body: updateMeSchema }),
  asyncHandler(async (req, res) => {
    const user = await authService.updateMe(req.auth!.userId, req.body);
    res.json(user);
  }),
);

meRouter.post(
  "/change-password",
  validate({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    await authService.changePassword(
      req.auth!.userId,
      req.body.currentPassword,
      req.body.newPassword,
    );
    res.json({ ok: true });
  }),
);

meRouter.delete(
  "/",
  asyncHandler(async (req, res) => {
    await authService.deleteMe(req.auth!.userId);
    clearRefreshCookie(res);
    res.status(204).end();
  }),
);
