import { z } from "zod";

/** Query schema for the paginated responses table (spec §4.7, §6). */
export const responsesQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.enum(["all", "completed", "partial"]).default("all"),
  /** Inclusive ISO date filters on the response start time. */
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});
export type ResponsesQuery = z.infer<typeof responsesQuerySchema>;
