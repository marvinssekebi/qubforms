import type { NextFunction, Request, Response, RequestHandler } from "express";

/**
 * Wrap an async route handler so thrown/rejected errors reach the central
 * error middleware. Express 5 forwards rejected promises automatically, but
 * this keeps intent explicit and supports mixed sync/async handlers.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => unknown,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
