import type { Request, Response } from "express";
import * as formService from "../services/forms/form.service";
import { listThemesForWorkspace } from "../services/theme.service";

export async function listForms(req: Request, res: Response) {
  const forms = await formService.listForms(req.workspace!.id);
  res.json({ forms });
}

export async function createForm(req: Request, res: Response) {
  const form = await formService.createForm(
    req.workspace!.id,
    req.auth!.userId,
    req.body,
  );
  res.status(201).json(form);
}

export async function getForm(req: Request, res: Response) {
  const form = await formService.getFormDetail(req.auth!.userId, String(req.params.formId));
  res.json(form);
}

export async function updateForm(req: Request, res: Response) {
  const form = await formService.updateForm(
    req.auth!.userId,
    String(req.params.formId),
    req.body,
  );
  res.json(form);
}

export async function deleteForm(req: Request, res: Response) {
  await formService.deleteForm(req.auth!.userId, String(req.params.formId));
  res.status(204).end();
}

export async function restoreForm(req: Request, res: Response) {
  await formService.restoreForm(req.auth!.userId, String(req.params.formId));
  res.status(204).end();
}

export async function purgeForm(req: Request, res: Response) {
  await formService.purgeForm(req.auth!.userId, String(req.params.formId));
  res.status(204).end();
}

export async function duplicateForm(req: Request, res: Response) {
  const form = await formService.duplicateForm(req.auth!.userId, String(req.params.formId));
  res.status(201).json(form);
}

export async function publishForm(req: Request, res: Response) {
  const form = await formService.publishForm(req.auth!.userId, String(req.params.formId));
  res.json(form);
}

export async function closeForm(req: Request, res: Response) {
  const form = await formService.closeForm(req.auth!.userId, String(req.params.formId));
  res.json(form);
}

export async function listThemes(req: Request, res: Response) {
  const themes = await listThemesForWorkspace(req.workspace!.id);
  res.json({ themes });
}
