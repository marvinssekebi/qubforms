import { z } from "zod";
import { LOGIC_OPERATORS, VARIABLE_TYPES } from "../constants";

/**
 * Logic rule & variable request schemas (spec §3 logic_rules / form_variables,
 * §5.3 rule builder). The domain types in ../domain.ts are the structural
 * contracts; these schemas validate untrusted builder input against them.
 */

export const logicOperatorSchema = z.enum(LOGIC_OPERATORS);

export const logicClauseSchema = z
  .object({
    fieldRef: z.string().min(1).optional(),
    variable: z.string().min(1).optional(),
    operator: logicOperatorSchema,
    value: z.union([z.string(), z.number(), z.boolean(), z.null()]).optional(),
  })
  .refine((c) => !!c.fieldRef || !!c.variable, {
    message: "A clause must target a field or a variable.",
  });

export const logicConditionGroupSchema = z.object({
  op: z.enum(["and", "or"]),
  clauses: z.array(logicClauseSchema).max(20),
});

export const logicActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("jump"), toRef: z.string().min(1) }),
  z.object({
    type: z.enum(["add", "subtract", "multiply", "set"]),
    variable: z.string().min(1),
    value: z.union([z.number(), z.string()]),
  }),
]);

export const createLogicRuleSchema = z.object({
  fieldRef: z.string().min(1).nullable().default(null),
  position: z.number().int().min(0).default(0),
  conditions: logicConditionGroupSchema,
  actions: z.array(logicActionSchema).min(1).max(20),
});
export type CreateLogicRuleInput = z.infer<typeof createLogicRuleSchema>;

export const updateLogicRuleSchema = z
  .object({
    fieldRef: z.string().min(1).nullable().optional(),
    position: z.number().int().min(0).optional(),
    conditions: logicConditionGroupSchema.optional(),
    actions: z.array(logicActionSchema).min(1).max(20).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });
export type UpdateLogicRuleInput = z.infer<typeof updateLogicRuleSchema>;

/* ------------------------------ Variables ------------------------------ */

// Variable names are referenced in recall (`@score`) and clauses, so keep them
// to a safe identifier charset.
const variableName = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, "Use letters, numbers and underscores.");

export const createVariableSchema = z.object({
  name: variableName,
  type: z.enum(VARIABLE_TYPES).default("number"),
  defaultValue: z.string().max(200).nullable().default(null),
});
export type CreateVariableInput = z.infer<typeof createVariableSchema>;

export const updateVariableSchema = z
  .object({
    name: variableName.optional(),
    type: z.enum(VARIABLE_TYPES).optional(),
    defaultValue: z.string().max(200).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });
export type UpdateVariableInput = z.infer<typeof updateVariableSchema>;
