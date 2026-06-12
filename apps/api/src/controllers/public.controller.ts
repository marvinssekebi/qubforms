import type { Request, Response } from "express";
import * as publicService from "../services/public.service";
import { listTemplates } from "../services/template.service";

export async function getTemplates(_req: Request, res: Response) {
  res.json({ templates: await listTemplates() });
}

function ctxOf(req: Request) {
  return {
    userAgent: req.headers["user-agent"],
    ip: req.ip,
    referer: req.headers.referer,
    deviceType: (req.body?.deviceType ?? req.body?.metadata?.deviceType) as
      | "desktop"
      | "mobile"
      | "tablet"
      | undefined,
  };
}

export async function getForm(req: Request, res: Response) {
  const result = await publicService.getPublicForm(String(req.params.slug));
  res.json(result);
}

export async function startResponse(req: Request, res: Response) {
  const result = await publicService.startResponse(String(req.params.slug), req.body, ctxOf(req));
  res.status(201).json(result);
}

export async function patchAnswers(req: Request, res: Response) {
  await publicService.patchAnswers(String(req.params.responseId), req.body.answers);
  res.status(204).end();
}

export async function submitResponse(req: Request, res: Response) {
  const result = await publicService.submitResponse(String(req.params.responseId), req.body);
  res.json(result);
}

export async function recordEvent(req: Request, res: Response) {
  await publicService.recordEvent(String(req.params.slug), req.body.kind, ctxOf(req));
  res.status(204).end();
}

export async function recordFieldViews(req: Request, res: Response) {
  await publicService.recordFieldViews(
    String(req.params.responseId),
    req.body.fieldRefs,
  );
  res.status(204).end();
}
