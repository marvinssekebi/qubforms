import type { ErrorCode, FieldIssue } from "@qub/shared";
import { HTTP_STATUS_BY_CODE } from "@qub/shared";

/**
 * Application error carrying a stable {@link ErrorCode}. The central error
 * handler turns this into the `{ error: { code, message, details? } }` envelope.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: FieldIssue[];

  constructor(code: ErrorCode, message: string, details?: FieldIssue[]) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = HTTP_STATUS_BY_CODE[code];
    this.details = details;
  }
}

export const badRequest = (m: string, d?: FieldIssue[]) =>
  new AppError("bad_request", m, d);
export const unauthorized = (m = "You must be signed in.") =>
  new AppError("unauthorized", m);
export const forbidden = (m = "You don't have access to this.") =>
  new AppError("forbidden", m);
export const notFound = (m = "Not found.") => new AppError("not_found", m);
export const conflict = (m: string) => new AppError("conflict", m);
