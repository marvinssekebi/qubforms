import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny, z } from "zod";
import { AppError } from "./errors";

interface Schemas {
  body?: ZodTypeAny;
  params?: ZodTypeAny;
  query?: ZodTypeAny;
}

/**
 * Zod validation middleware (spec §6). Parsed/coerced values replace the raw
 * request data so downstream handlers consume typed, trusted input. On failure
 * it throws a `validation_error` with flattened field issues.
 */
export function validate(schemas: Schemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    for (const key of ["body", "params", "query"] as const) {
      const schema = schemas[key];
      if (!schema) continue;
      const result = schema.safeParse(req[key]);
      if (!result.success) {
        const details = result.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        }));
        throw new AppError("validation_error", "Validation failed.", details);
      }
      // req.query is a getter in Express 5; assign onto a writable holder.
      if (key === "query") {
        Object.defineProperty(req, "validatedQuery", {
          value: result.data,
          writable: true,
          configurable: true,
        });
      } else {
        req[key] = result.data;
      }
    }
    next();
  };
}

/** Helper to read coerced query values stashed by {@link validate}. */
export function getQuery<T extends ZodTypeAny>(req: Request): z.infer<T> {
  return (req as Request & { validatedQuery: z.infer<T> }).validatedQuery;
}
