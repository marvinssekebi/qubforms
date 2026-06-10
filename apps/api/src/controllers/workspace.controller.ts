import type { Request, Response } from "express";
import * as ws from "../services/workspace.service";

const uid = (req: Request) => req.auth!.userId;
const wid = (req: Request) => String(req.params.workspaceId);

export async function getDetail(req: Request, res: Response) {
  res.json(await ws.getWorkspaceDetail(uid(req), wid(req)));
}
export async function rename(req: Request, res: Response) {
  res.json(await ws.renameWorkspace(uid(req), wid(req), req.body.name));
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
