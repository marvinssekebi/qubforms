import { z } from "zod";
import { VIEW_EVENT_KINDS } from "../constants";
import { answerValueSchema } from "../fields/answers";

/** Public response/answer/event request schemas (spec §6 public endpoints). */

export const startResponseSchema = z.object({
  hiddenFields: z.record(z.string()).default({}),
  metadata: z
    .object({
      userAgent: z.string().optional(),
      deviceType: z.enum(["desktop", "mobile", "tablet"]).optional(),
      referer: z.string().optional(),
    })
    .optional(),
});
export type StartResponseInput = z.infer<typeof startResponseSchema>;

export const answerEntrySchema = z.object({
  fieldRef: z.string().min(1),
  value: answerValueSchema,
});
export type AnswerEntry = z.infer<typeof answerEntrySchema>;

export const patchAnswersSchema = z.object({
  answers: z.array(answerEntrySchema),
});
export type PatchAnswersInput = z.infer<typeof patchAnswersSchema>;

export const submitResponseSchema = z.object({
  answers: z.array(answerEntrySchema),
  variableValues: z.record(z.union([z.number(), z.string()])).optional(),
  durationSeconds: z.number().int().min(0).optional(),
});
export type SubmitResponseInput = z.infer<typeof submitResponseSchema>;

export const eventSchema = z.object({
  kind: z.enum(VIEW_EVENT_KINDS),
  deviceType: z.enum(["desktop", "mobile", "tablet"]).optional(),
});
export type EventInput = z.infer<typeof eventSchema>;

export const fieldViewsSchema = z.object({
  fieldRefs: z.array(z.string().min(1).max(120)).min(1).max(200),
});
export type FieldViewsInput = z.infer<typeof fieldViewsSchema>;
