import type { UploadKind } from "@qub/shared";
import { db } from "../db/client";
import { uploads } from "../db/schema/index";
import { storage } from "../lib/storage";

export interface UploadResult {
  id: string;
  url: string;
  fileName: string;
  sizeBytes: number;
}

/** Persist an uploaded file to storage + the `uploads` table (spec §3, §6). */
export async function saveUpload(input: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  size: number;
  kind: UploadKind;
  workspaceId?: string | null;
  formId?: string | null;
  responseId?: string | null;
}): Promise<UploadResult> {
  const stored = await storage().save({
    buffer: input.buffer,
    fileName: input.fileName,
    mimeType: input.mimeType,
  });

  const [row] = await db
    .insert(uploads)
    .values({
      workspaceId: input.workspaceId ?? null,
      formId: input.formId ?? null,
      responseId: input.responseId ?? null,
      kind: input.kind,
      path: stored.key,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.size,
    })
    .returning({ id: uploads.id });

  return { id: row!.id, url: stored.url, fileName: input.fileName, sizeBytes: input.size };
}
