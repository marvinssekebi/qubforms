import { Router, type Router as ExpressRouter } from "express";
import { z } from "zod";
import {
  createApiKeySchema,
  createFormSchema,
  createThemeSchema,
  inviteMemberSchema,
  updateMemberRoleSchema,
  updateThemeSchema,
  updateWorkspaceSchema,
} from "@qub/shared";
import * as forms from "../controllers/forms.controller";
import * as themes from "../controllers/theme.controller";
import * as ws from "../controllers/workspace.controller";
import * as platform from "../controllers/apikey.controller";
import { requireAuth } from "../middleware/auth";
import { requireWorkspace, requireRole } from "../middleware/workspace";
import { validate } from "../http/validate";
import { asyncHandler } from "../http/async-handler";

export const workspacesRouter: ExpressRouter = Router();

workspacesRouter.use(requireAuth);
workspacesRouter.use("/:workspaceId", requireWorkspace("workspaceId"));

workspacesRouter.get("/:workspaceId/forms", asyncHandler(forms.listForms));
workspacesRouter.post(
  "/:workspaceId/forms",
  validate({ body: createFormSchema }),
  asyncHandler(forms.createForm),
);
workspacesRouter.get("/:workspaceId/trash", asyncHandler(ws.listTrash));
workspacesRouter.delete("/:workspaceId/trash", requireRole("admin"), asyncHandler(ws.emptyTrash));

workspacesRouter.get(
  "/:workspaceId/insights",
  validate({ query: ws.insightsQuerySchema }),
  asyncHandler(ws.insights),
);
workspacesRouter.get(
  "/:workspaceId/integrations",
  requireRole("admin"),
  asyncHandler(ws.integrations),
);

workspacesRouter.get("/:workspaceId/themes", asyncHandler(forms.listThemes));
workspacesRouter.post(
  "/:workspaceId/themes",
  validate({ body: createThemeSchema }),
  asyncHandler(themes.createTheme),
);
workspacesRouter.patch(
  "/:workspaceId/themes/:themeId",
  validate({ body: updateThemeSchema }),
  asyncHandler(themes.updateTheme),
);
workspacesRouter.delete("/:workspaceId/themes/:themeId", asyncHandler(themes.deleteTheme));

// Workspace settings + members (spec §4.9, §5.4)
workspacesRouter.get("/:workspaceId", asyncHandler(ws.getDetail));
workspacesRouter.patch(
  "/:workspaceId",
  requireRole("owner"),
  validate({ body: updateWorkspaceSchema }),
  asyncHandler(ws.rename),
);
workspacesRouter.post(
  "/:workspaceId/invites",
  requireRole("admin"),
  validate({ body: inviteMemberSchema }),
  asyncHandler(ws.invite),
);
workspacesRouter.delete(
  "/:workspaceId/invites/:inviteId",
  requireRole("admin"),
  asyncHandler(ws.revokeInvite),
);
workspacesRouter.delete(
  "/:workspaceId/members/:memberId",
  requireRole("admin"),
  asyncHandler(ws.removeMember),
);
workspacesRouter.patch(
  "/:workspaceId/members/:memberId",
  requireRole("owner"),
  validate({ body: updateMemberRoleSchema }),
  asyncHandler(ws.updateMemberRole),
);
workspacesRouter.post("/:workspaceId/leave", asyncHandler(ws.leave));

// API keys (spec §5.5)
workspacesRouter.get("/:workspaceId/api-keys", requireRole("admin"), asyncHandler(platform.listApiKeys));
workspacesRouter.post(
  "/:workspaceId/api-keys",
  requireRole("admin"),
  validate({ body: createApiKeySchema }),
  asyncHandler(platform.createApiKey),
);
workspacesRouter.delete(
  "/:workspaceId/api-keys/:keyId",
  requireRole("admin"),
  asyncHandler(platform.revokeApiKey),
);

// Use a template → clone into this workspace (spec §4.3)
workspacesRouter.post(
  "/:workspaceId/use-template/:templateId",
  validate({ params: z.object({ workspaceId: z.string().uuid(), templateId: z.string().uuid() }) }),
  asyncHandler(platform.useTemplateHandler),
);
