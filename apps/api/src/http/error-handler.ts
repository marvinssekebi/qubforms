import type { ErrorRequestHandler, RequestHandler } from "express";
import type { ApiErrorBody } from "@qub/shared";
import { AppError } from "./errors";
import { logger } from "../lib/logger";

/** 404 for unmatched routes. */
export const notFoundHandler: RequestHandler = (_req, res) => {
  const body: ApiErrorBody = {
    error: { code: "not_found", message: "Route not found." },
  };
  res.status(404).json(body);
};

/** Central error handler — produces the consistent error envelope (§6). */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    const body: ApiErrorBody = {
      error: { code: err.code, message: err.message, details: err.details },
    };
    res.status(err.status).json(body);
    return;
  }

  logger.error({ err }, "Unhandled error");
  const body: ApiErrorBody = {
    error: { code: "internal_error", message: "Something went wrong." },
  };
  res.status(500).json(body);
};
