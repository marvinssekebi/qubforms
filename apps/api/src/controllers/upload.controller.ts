import type { Request, Response } from "express";
import { UPLOAD_KINDS, type UploadKind } from "@qub/shared";
import { saveUpload } from "../services/upload.service";
import { badRequest } from "../http/errors";

function fileOf(req: Request) {
  const file = (req as Request & { file?: Express.Multer.File }).file;
  if (!file) throw badRequest("No file uploaded.");
  return file;
}

/** Authenticated upload (avatar, theme background, field attachment). */
export async function authedUpload(req: Request, res: Response) {
  const file = fileOf(req);
  const kindRaw = String(req.body?.kind ?? "field_attachment");
  const kind: UploadKind = (UPLOAD_KINDS as readonly string[]).includes(kindRaw)
    ? (kindRaw as UploadKind)
    : "field_attachment";

  const result = await saveUpload({
    buffer: file.buffer,
    fileName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
    kind,
    workspaceId: req.body?.workspaceId ?? null,
    formId: req.body?.formId ?? null,
  });
  res.status(201).json(result);
}

/** Public answer-file upload (file_upload questions). Stored as `answer_file`. */
export async function publicUpload(req: Request, res: Response) {
  const file = fileOf(req);
  const result = await saveUpload({
    buffer: file.buffer,
    fileName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
    kind: "answer_file",
    responseId: req.body?.responseId ?? null,
  });
  res.status(201).json(result);
}
