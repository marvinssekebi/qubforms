import { z } from "zod";
import { DIGEST_CADENCES } from "../constants";
import { emailSchema } from "./auth";

/** Workspace / membership / API-key request schemas (spec §4.9, §5.4, §5.5). */

export const updateWorkspaceSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    digestCadence: z.enum(DIGEST_CADENCES).optional(),
  })
  .refine((v) => v.name !== undefined || v.digestCadence !== undefined, {
    message: "Nothing to update.",
  });
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;

// You can invite (and assign) admin or member — never another owner. Ownership
// transfer is a separate, owner-only action not modeled here.
export const invitableRoleSchema = z.enum(["admin", "member"]);

export const inviteMemberSchema = z.object({
  email: emailSchema,
  role: invitableRoleSchema.default("member"),
});
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export const updateMemberRoleSchema = z.object({
  role: invitableRoleSchema,
});
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;

export const createApiKeySchema = z.object({
  name: z.string().trim().min(1).max(80),
});
export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;
