import type { Request, Response } from "express";
import { z } from "zod";
import * as ws from "../services/workspace.service";
import * as formService from "../services/forms/form.service";
import { getWorkspaceInsights } from "../services/results.service";
import { getWorkspaceIntegrations } from "../services/integrations/rollup.service";
import { getQuery } from "../http/validate";

const uid = (req: Request) => req.auth!.userId;
const wid = (req: Request) => String(req.params.workspaceId);

/** Query schema for the Insights endpoint; shared with the route's validator. */
export const insightsQuerySchema = z.object({
  period: z.enum(["7d", "30d", "90d", "all"]).default("30d"),
});

export async function listTrash(req: Request, res: Response) {
  res.json({ forms: await formService.listTrashedForms(wid(req)) });
}
export async function emptyTrash(req: Request, res: Response) {
  await formService.emptyTrash(wid(req));
  res.status(204).end();
}
export async function insights(req: Request, res: Response) {
  const { period } = getQuery<typeof insightsQuerySchema>(req);
  res.json(await getWorkspaceInsights(wid(req), period));
}
export async function integrations(req: Request, res: Response) {
  res.json(await getWorkspaceIntegrations(wid(req)));
}

export async function getDetail(req: Request, res: Response) {
  res.json(await ws.getWorkspaceDetail(uid(req), wid(req)));
}
export async function rename(req: Request, res: Response) {
  res.json(await ws.updateWorkspace(uid(req), wid(req), req.body));
}
export async function invite(req: Request, res: Response) {
  res.status(201).json(await ws.inviteMember(uid(req), wid(req), req.body));
}
export async function revokeInvite(req: Request, res: Response) {
  await ws.revokeInvite(uid(req), wid(req), String(req.params.inviteId));
  res.status(204).end();
}
export async function removeMember(req: Request, res: Response) {
  await ws.removeMember(uid(req), wid(req), String(req.params.memberId));
  res.status(204).end();
}
export async function updateMemberRole(req: Request, res: Response) {
  await ws.updateMemberRole(uid(req), wid(req), String(req.params.memberId), req.body);
  res.status(204).end();
}
export async function leave(req: Request, res: Response) {
  await ws.leaveWorkspace(uid(req), wid(req));
  res.status(204).end();
}

/* ------------------------------- Invites -------------------------------- */

export async function previewInvite(req: Request, res: Response) {
  res.json(await ws.previewInvite(String(req.params.token)));
}
export async function acceptInvite(req: Request, res: Response) {
  const result = await ws.acceptInvite(req.auth!.userId, String(req.params.token));
  res.json(result);
}
