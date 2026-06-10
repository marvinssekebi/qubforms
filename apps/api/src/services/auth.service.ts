import { and, eq, isNull } from "drizzle-orm";
import {
  REFRESH_TOKEN_TTL_SECONDS,
  ACCESS_TOKEN_TTL_SECONDS,
  type AuthSession,
  type PublicUser,
  type PublicWorkspace,
} from "@qub/shared";
import { db } from "../db/client";
import {
  emailVerificationTokens,
  passwordResetTokens,
  sessions,
  users,
  workspaceMembers,
  workspaces,
} from "../db/schema/index";
import { hashPassword, verifyPassword, generateToken, hashToken } from "../lib/crypto";
import { signAccessToken } from "../lib/jwt";
import { slugify } from "../lib/slug";
import { conflict, unauthorized, notFound } from "../http/errors";
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
} from "./email/index";

interface RequestContext {
  userAgent?: string;
  ip?: string;
}

type UserRow = typeof users.$inferSelect;

function toPublicUser(u: UserRow): PublicUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    avatarUrl: u.avatarUrl,
    emailVerifiedAt: u.emailVerifiedAt?.toISOString() ?? null,
    createdAt: u.createdAt.toISOString(),
  };
}

async function listWorkspacesForUser(userId: string): Promise<PublicWorkspace[]> {
  const rows = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      role: workspaceMembers.role,
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
    .where(eq(workspaceMembers.userId, userId));
  return rows;
}

/** Issue a new session row + access token. Returns the raw refresh token once. */
async function issueSession(userId: string, ctx: RequestContext) {
  const refreshToken = generateToken(48);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);
  const [session] = await db
    .insert(sessions)
    .values({
      userId,
      refreshTokenHash: hashToken(refreshToken),
      userAgent: ctx.userAgent ?? null,
      ip: ctx.ip ?? null,
      expiresAt,
    })
    .returning({ id: sessions.id });

  const accessToken = await signAccessToken({ sub: userId, sid: session!.id });
  return { refreshToken, accessToken, sessionId: session!.id };
}

async function buildAuthSession(
  user: UserRow,
  accessToken: string,
): Promise<AuthSession> {
  const workspacesList = await listWorkspacesForUser(user.id);
  return {
    user: toPublicUser(user),
    workspaces: workspacesList,
    accessToken,
    accessTokenExpiresAt: new Date(
      Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000,
    ).toISOString(),
  };
}

export interface SignupResult {
  auth: AuthSession;
  refreshToken: string;
}

export async function signup(
  input: { name: string; email: string; password: string; workspaceName?: string },
  ctx: RequestContext,
): Promise<SignupResult> {
  const existing = await db.query.users.findFirst({
    where: eq(users.email, input.email),
  });
  if (existing) throw conflict("An account with that email already exists.");

  const passwordHash = await hashPassword(input.password);

  // User + workspace + owner membership are created atomically: a user must
  // never exist without a home workspace (spec: workspace creation on signup).
  const user = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(users)
      .values({ name: input.name, email: input.email, passwordHash })
      .returning();

    const wsName = input.workspaceName?.trim() || `${input.name}'s workspace`;
    const [ws] = await tx
      .insert(workspaces)
      .values({ name: wsName, slug: slugify(wsName), ownerId: created!.id })
      .returning({ id: workspaces.id });

    await tx.insert(workspaceMembers).values({
      workspaceId: ws!.id,
      userId: created!.id,
      role: "owner",
      joinedAt: new Date(),
    });

    return created!;
  });

  // Fire-and-await the verification email (real send path, configurable transport).
  const verifyToken = generateToken();
  await db.insert(emailVerificationTokens).values({
    userId: user.id,
    tokenHash: hashToken(verifyToken),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });
  await sendVerificationEmail(user.email, verifyToken);

  const { accessToken, refreshToken } = await issueSession(user.id, ctx);
  return { auth: await buildAuthSession(user, accessToken), refreshToken };
}

export async function login(
  input: { email: string; password: string },
  ctx: RequestContext,
): Promise<SignupResult> {
  const user = await db.query.users.findFirst({ where: eq(users.email, input.email) });
  // Constant-ish failure path: verify against a dummy hash when user is absent
  // is overkill here; we simply reject with the same message either way.
  if (!user || !user.passwordHash) throw unauthorized("Incorrect email or password.");
  const ok = await verifyPassword(user.passwordHash, input.password);
  if (!ok) throw unauthorized("Incorrect email or password.");

  const { accessToken, refreshToken } = await issueSession(user.id, ctx);
  return { auth: await buildAuthSession(user, accessToken), refreshToken };
}

/**
 * Rotate a refresh token: validate the presented token against an active
 * session, revoke it, and issue a fresh session. Rotation means a stolen
 * refresh token is usable at most once before the legitimate client rotates it.
 */
export async function refresh(
  presentedToken: string,
  ctx: RequestContext,
): Promise<SignupResult> {
  if (!presentedToken) throw unauthorized("Missing refresh token.");
  const tokenHash = hashToken(presentedToken);
  const session = await db.query.sessions.findFirst({
    where: and(eq(sessions.refreshTokenHash, tokenHash), isNull(sessions.revokedAt)),
  });
  if (!session || session.expiresAt.getTime() < Date.now()) {
    throw unauthorized("Session expired. Please sign in again.");
  }

  const user = await db.query.users.findFirst({ where: eq(users.id, session.userId) });
  if (!user) throw unauthorized("Account no longer exists.");

  // Revoke the old session and issue a new one (rotation).
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(eq(sessions.id, session.id));
  const { accessToken, refreshToken } = await issueSession(user.id, ctx);
  return { auth: await buildAuthSession(user, accessToken), refreshToken };
}

export async function logout(presentedToken: string | undefined): Promise<void> {
  if (!presentedToken) return;
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(eq(sessions.refreshTokenHash, hashToken(presentedToken)));
}

export async function verifyEmail(token: string): Promise<void> {
  const tokenHash = hashToken(token);
  const row = await db.query.emailVerificationTokens.findFirst({
    where: eq(emailVerificationTokens.tokenHash, tokenHash),
  });
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) {
    throw notFound("This verification link is invalid or has expired.");
  }
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(eq(users.id, row.userId));
    await tx
      .update(emailVerificationTokens)
      .set({ usedAt: new Date() })
      .where(eq(emailVerificationTokens.id, row.id));
  });
}

/**
 * Always returns void without revealing whether the email exists — prevents
 * account enumeration. The email only sends if a matching user is found.
 */
export async function forgotPassword(email: string): Promise<void> {
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user) return;
  const token = generateToken();
  await db.insert(passwordResetTokens).values({
    userId: user.id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });
  await sendPasswordResetEmail(user.email, token);
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const tokenHash = hashToken(token);
  const row = await db.query.passwordResetTokens.findFirst({
    where: eq(passwordResetTokens.tokenHash, tokenHash),
  });
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) {
    throw notFound("This reset link is invalid or has expired.");
  }
  const passwordHash = await hashPassword(newPassword);
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, row.userId));
    await tx
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, row.id));
    // Revoke all sessions on password reset (security best practice).
    await tx
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.userId, row.userId));
  });
}

export async function getAuthSession(
  userId: string,
  accessToken: string,
): Promise<AuthSession> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) throw unauthorized();
  return buildAuthSession(user, accessToken);
}

export async function updateMe(
  userId: string,
  patch: { name?: string; avatarUrl?: string | null },
): Promise<PublicUser> {
  const [updated] = await db
    .update(users)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();
  if (!updated) throw notFound("User not found.");
  return toPublicUser(updated);
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user || !user.passwordHash) throw unauthorized();
  const ok = await verifyPassword(user.passwordHash, currentPassword);
  if (!ok) throw unauthorized("Your current password is incorrect.");
  const passwordHash = await hashPassword(newPassword);
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, userId));
    // Sign out everywhere except optionally the current session.
    await tx
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.userId, userId));
  });
}

export async function deleteMe(userId: string): Promise<void> {
  // Owned workspaces are removed via cascade once the user row goes; but the
  // workspaces.ownerId FK uses `restrict`, so we must remove owned workspaces
  // first. Cascades then clean up forms, responses, etc.
  await db.transaction(async (tx) => {
    await tx.delete(workspaces).where(eq(workspaces.ownerId, userId));
    await tx.delete(users).where(eq(users.id, userId));
  });
}
