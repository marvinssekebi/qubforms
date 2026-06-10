import { getAccessToken } from "@/lib/api";

export interface UploadResult {
  id: string;
  url: string;
  fileName: string;
  sizeBytes: number;
}

/**
 * Upload a file via multipart to the API. Public answer-file uploads go to
 * `/public/uploads`; authenticated uploads (avatar, attachments) carry a `kind`.
 */
export async function uploadFile(
  file: File,
  opts: { kind?: string; responseId?: string; authed?: boolean } = {},
): Promise<UploadResult> {
  const form = new FormData();
  form.append("file", file);
  if (opts.kind) form.append("kind", opts.kind);
  if (opts.responseId) form.append("responseId", opts.responseId);

  const path = opts.authed ? "/api/uploads" : "/api/public/uploads";
  const headers: Record<string, string> = {};
  if (opts.authed && getAccessToken()) headers.Authorization = `Bearer ${getAccessToken()}`;

  const res = await fetch(path, {
    method: "POST",
    headers,
    credentials: "include",
    body: form,
  });
  if (!res.ok) {
    const msg = res.status === 413 ? "That file is too large." : "Upload failed.";
    throw new Error(msg);
  }
  return (await res.json()) as UploadResult;
}
