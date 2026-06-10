import type { Request, Response } from "express";
import * as apiKeys from "../services/apikey.service";
import { useTemplate } from "../services/forms/form.service";

const wid = (req: Request) => req.workspace!.id;

export async function listApiKeys(req: Request, res: Response) {
  res.json({ apiKeys: await apiKeys.listApiKeys(wid(req)) });
}
export async function createApiKey(req: Request, res: Response) {
  res.status(201).json(await apiKeys.createApiKey(wid(req), req.body));
}
export async function revokeApiKey(req: Request, res: Response) {
  await apiKeys.revokeApiKey(wid(req), String(req.params.keyId));
  res.status(204).end();
}

export async function useTemplateHandler(req: Request, res: Response) {
  const form = await useTemplate(req.auth!.userId, String(req.params.templateId), req.workspace!.id);
  res.status(201).json(form);
}
