import { z } from "zod";

/**
 * Auth request/response schemas — shared so the client validates for UX and
 * the API re-validates authoritatively against the *same* rules.
 */

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("That doesn't look like a valid email.")
  .max(254);

/**
 * Password policy.
 *
 * This is a genuine security-vs-UX trade-off: stricter rules (special chars,
 * no breached passwords) harden accounts but add signup friction. The default
 * below requires length + mixed character classes. Tune `passwordSchema` to
 * match the product's risk posture.
 */
export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "That password is too long.")
  .regex(/[a-z]/, "Include a lowercase letter.")
  .regex(/[A-Z]/, "Include an uppercase letter.")
  .regex(/[0-9]/, "Include a number.");

export const nameSchema = z.string().trim().min(1, "Please enter your name.").max(120);

export const signupSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  /** Optional workspace name; defaults to "<name>'s workspace" server-side. */
  workspaceName: z.string().trim().min(1).max(120).optional(),
});
export type SignupInput = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Please enter your password."),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: passwordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const updateMeSchema = z
  .object({
    name: nameSchema.optional(),
    avatarUrl: z.string().url().nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });
export type UpdateMeInput = z.infer<typeof updateMeSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/** Shape returned to the client for the authenticated user. */
export interface PublicUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  emailVerifiedAt: string | null;
  createdAt: string;
}

export interface PublicWorkspace {
  id: string;
  name: string;
  slug: string;
  role: import("../constants").MemberRole;
}

export interface AuthSession {
  user: PublicUser;
  workspaces: PublicWorkspace[];
  accessToken: string;
  accessTokenExpiresAt: string;
}
