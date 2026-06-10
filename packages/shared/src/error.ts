/**
 * The consistent error envelope every API route returns (spec §6):
 *   { error: { code, message, details? } }
 *
 * `code` is a stable machine-readable string; the client switches on it.
 */

export const ERROR_CODES = [
  "bad_request",
  "validation_error",
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "rate_limited",
  "payload_too_large",
  "internal_error",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** A single field-level validation issue, mirroring Zod's flattened shape. */
export interface FieldIssue {
  path: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    details?: FieldIssue[];
  };
}

export const HTTP_STATUS_BY_CODE: Record<ErrorCode, number> = {
  bad_request: 400,
  validation_error: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  payload_too_large: 413,
  internal_error: 500,
};
