import type { Request, Response } from "express";
import * as fieldService from "../services/forms/field.service";

const uid = (req: Request) => req.auth!.userId;
const fid = (req: Request) => String(req.params.formId);

export async function createField(req: Request, res: Response) {
  res.status(201).json(await fieldService.createField(uid(req), fid(req), req.body));
}
export async function updateField(req: Request, res: Response) {
  res.json(
    await fieldService.updateField(uid(req), fid(req), String(req.params.fieldId), req.body),
  );
}
export async function deleteField(req: Request, res: Response) {
  await fieldService.deleteField(uid(req), fid(req), String(req.params.fieldId));
  res.status(204).end();
}
export async function duplicateField(req: Request, res: Response) {
  res
    .status(201)
    .json(await fieldService.duplicateField(uid(req), fid(req), String(req.params.fieldId)));
}
export async function reorderField(req: Request, res: Response) {
  res.json(
    await fieldService.reorderField(
      uid(req),
      fid(req),
      String(req.params.fieldId),
      req.body.afterFieldId ?? null,
    ),
  );
}

export async function upsertWelcome(req: Request, res: Response) {
  res.json(await fieldService.upsertWelcomeScreen(uid(req), fid(req), req.body));
}
export async function deleteWelcome(req: Request, res: Response) {
  await fieldService.deleteWelcomeScreen(uid(req), fid(req));
  res.status(204).end();
}

export async function createEnding(req: Request, res: Response) {
  res.status(201).json(await fieldService.createEnding(uid(req), fid(req), req.body));
}
export async function updateEnding(req: Request, res: Response) {
  res.json(
    await fieldService.updateEnding(uid(req), fid(req), String(req.params.endingId), req.body),
  );
}
export async function deleteEnding(req: Request, res: Response) {
  await fieldService.deleteEnding(uid(req), fid(req), String(req.params.endingId));
  res.status(204).end();
}
