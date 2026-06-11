import { and, asc, eq, isNull } from "drizzle-orm";
import {
  ROLE_RANK,
  type InviteMemberInput,
  type InvitePreviewDto,
  type MemberRole,
  type UpdateMemberRoleInput,
  type UpdateWorkspaceInput,
  type WorkspaceDetailDto,
  type WorkspaceInviteDto,
  type WorkspaceMemberDto,
} from "@qub/shared";
import { db } from "../db/client";
import { users, workspaceInvites, workspaceMembers, workspaces } from "../db/schema/index";
import { badRequest, conflict, forbidden, notFound } from "../http/errors";
import { generateToken, hashToken } from "../lib/crypto";
import { sendWorkspaceInviteEmail } from "./email/index";

type WorkspaceRow = typeof workspaces.$inferSelect;

/** The caller's role in a workspace, or null if they're not a member. */
export async function getMembershipRole(
  userId: string,
  workspaceId: string,
): Promise<MemberRole | null> {
  const row = await db.query.workspaceMembers.findFirst({
    where: and(
      eq(workspaceMembers.workspaceId, workspaceId),
      eq(workspaceMembers.userId, userId),
    ),
    columns: { role: true },
  });
  return row?.role ?? null;
}

export async function findWorkspaceBySlug(slug: string) {
  return db.query.workspaces.findFirst({ where: eq(workspaces.slug, slug) });
}

export async function findWorkspaceById(id: string) {
  return db.query.workspaces.findFirst({ where: eq(workspaces.id, id) });
}

/** Load a workspace and assert the caller has at least `minRole`. */
async function requireWorkspaceRole(
  userId: string,
  workspaceId: string,
  minRole: MemberRole = "member",
): Promise<{ workspace: WorkspaceRow; role: MemberRole }> {
  const workspace = await findWorkspaceById(workspaceId);
  if (!workspace) throw notFound("Workspace not found.");
  const role = await getMembershipRole(userId, workspaceId);
  if (!role) throw forbidden("You're not a member of this workspace.");
  if (ROLE_RANK[role] < ROLE_RANK[minRole]) {
    throw forbidden("You don't have permission to do that.");
  }
  return { workspace, role };
}

async function loadMembers(workspaceId: string, ownerId: string): Promise<WorkspaceMemberDto[]> {
  const rows = await db
    .select({
      userId: workspaceMembers.userId,
      role: workspaceMembers.role,
      joinedAt: workspaceMembers.joinedAt,
      name: users.name,
      email: users.email,
      avatarUrl: users.avatarUrl,
    })
    .from(workspaceMembers)
    .innerJoin(users, eq(users.id, workspaceMembers.userId))
    .where(eq(workspaceMembers.workspaceId, workspaceId))
    .orderBy(asc(workspaceMembers.joinedAt));
  return rows.map((r) => ({
    userId: r.userId,
    name: r.name,
    email: r.email,
    avatarUrl: r.avatarUrl,
    role: r.role,
    joinedAt: r.joinedAt?.toISOString() ?? null,
    isOwner: r.userId === ownerId,
  }));
}

async function loadInvites(workspaceId: string): Promise<WorkspaceInviteDto[]> {
  const rows = await db
    .select()
    .from(workspaceInvites)
    .where(and(eq(workspaceInvites.workspaceId, workspaceId), isNull(workspaceInvites.acceptedAt)))
    .orderBy(asc(workspaceInvites.createdAt));
  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    role: r.role,
    expiresAt: r.expiresAt.toISOString(),
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function getWorkspaceDetail(
  userId: string,
  workspaceId: string,
): Promise<WorkspaceDetailDto> {
  const { workspace, role } = await requireWorkspaceRole(userId, workspaceId);
  const [members, invites] = await Promise.all([
    loadMembers(workspaceId, workspace.ownerId),
    // Pending invites are admin+ only; members see an empty list.
    ROLE_RANK[role] >= ROLE_RANK.admin ? loadInvites(workspaceId) : Promise.resolve([]),
  ]);
  return {
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug,
    ownerId: workspace.ownerId,
    role,
    digestCadence: workspace.digestCadence,
    members,
    invites,
  };
}

export async function updateWorkspace(
  userId: string,
  workspaceId: string,
  input: UpdateWorkspaceInput,
): Promise<WorkspaceDetailDto> {
  await requireWorkspaceRole(userId, workspaceId, "owner");
  const patch: Partial<typeof workspaces.$inferInsert> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.digestCadence !== undefined) patch.digestCadence = input.digestCadence;
  await db.update(workspaces).set(patch).where(eq(workspaces.id, workspaceId));
  return getWorkspaceDetail(userId, workspaceId);
}

export async function inviteMember(
  userId: string,
  workspaceId: string,
  input: InviteMemberInput,
): Promise<WorkspaceInviteDto> {
  const { workspace } = await requireWorkspaceRole(userId, workspaceId, "admin");

  // Already a member?
  const existingUser = await db.query.users.findFirst({ where: eq(users.email, input.email) });
  if (existingUser) {
    const membership = await getMembershipRole(existingUser.id, workspaceId);
    if (membership) throw conflict("That person is already a member.");
  }

  // Replace any prior pending invite for this email.
  await db
    .delete(workspaceInvites)
    .where(
      and(
        eq(workspaceInvites.workspaceId, workspaceId),
        eq(workspaceInvites.email, input.email),
        isNull(workspaceInvites.acceptedAt),
      ),
    );

  const token = generateToken();
  const [created] = await db
    .insert(workspaceInvites)
    .values({
      workspaceId,
      email: input.email,
      role: input.role,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    })
    .returning();
  await sendWorkspaceInviteEmail(input.email, workspace.name, token);

  return {
    id: created!.id,
    email: created!.email,
    role: created!.role,
    expiresAt: created!.expiresAt.toISOString(),
    createdAt: created!.createdAt.toISOString(),
  };
}

export async function revokeInvite(
  userId: string,
  workspaceId: string,
  inviteId: string,
): Promise<void> {
  await requireWorkspaceRole(userId, workspaceId, "admin");
  await db
    .delete(workspaceInvites)
    .where(and(eq(workspaceInvites.id, inviteId), eq(workspaceInvites.workspaceId, workspaceId)));
}

export async function removeMember(
  userId: string,
  workspaceId: string,
  targetUserId: string,
): Promise<void> {
  const { workspace, role } = await requireWorkspaceRole(userId, workspaceId, "admin");
  if (targetUserId === workspace.ownerId) throw badRequest("The owner can't be removed.");
  const targetRole = await getMembershipRole(targetUserId, workspaceId);
  if (!targetRole) throw notFound("Member not found.");
  // Admins can only remove members; owners can remove admins too.
  if (ROLE_RANK[targetRole] >= ROLE_RANK[role] && role !== "owner") {
    throw forbidden("You can't remove a member with an equal or higher role.");
  }
  await db
    .delete(workspaceMembers)
    .where(
      and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, targetUserId)),
    );
}

export async function updateMemberRole(
  userId: string,
  workspaceId: string,
  targetUserId: string,
  input: UpdateMemberRoleInput,
): Promise<void> {
  const { workspace } = await requireWorkspaceRole(userId, workspaceId, "owner");
  if (targetUserId === workspace.ownerId) throw badRequest("The owner's role can't be changed.");
  const targetRole = await getMembershipRole(targetUserId, workspaceId);
  if (!targetRole) throw notFound("Member not found.");
  await db
    .update(workspaceMembers)
    .set({ role: input.role })
    .where(
      and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, targetUserId)),
    );
}

export async function leaveWorkspace(userId: string, workspaceId: string): Promise<void> {
  const { workspace } = await requireWorkspaceRole(userId, workspaceId);
  if (workspace.ownerId === userId) {
    throw badRequest("The owner can't leave. Transfer ownership or delete the workspace.");
  }
  await db
    .delete(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)));
}

/* ------------------------------- Invites -------------------------------- */

export async function previewInvite(token: string): Promise<InvitePreviewDto> {
  const invite = await db.query.workspaceInvites.findFirst({
    where: eq(workspaceInvites.tokenHash, hashToken(token)),
  });
  if (!invite || invite.acceptedAt) throw notFound("This invite is invalid or already used.");
  const workspace = await findWorkspaceById(invite.workspaceId);
  return {
    workspaceName: workspace?.name ?? "a workspace",
    email: invite.email,
    role: invite.role,
    expired: invite.expiresAt.getTime() < Date.now(),
  };
}

export async function acceptInvite(
  userId: string,
  token: string,
): Promise<{ workspaceSlug: string }> {
  const invite = await db.query.workspaceInvites.findFirst({
    where: eq(workspaceInvites.tokenHash, hashToken(token)),
  });
  if (!invite || invite.acceptedAt) throw notFound("This invite is invalid or already used.");
  if (invite.expiresAt.getTime() < Date.now()) throw badRequest("This invite has expired.");
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) throw notFound("Account not found.");
  if (invite.email.toLowerCase() !== user.email.toLowerCase()) {
    throw forbidden("This invite was sent to a different email address.");
  }
  const workspace = await findWorkspaceById(invite.workspaceId);
  if (!workspace) throw notFound("Workspace not found.");

  await db.transaction(async (tx) => {
    await tx
      .insert(workspaceMembers)
      .values({
        workspaceId: invite.workspaceId,
        userId,
        role: invite.role,
        invitedAt: invite.createdAt,
        joinedAt: new Date(),
      })
      .onConflictDoNothing();
    await tx
      .update(workspaceInvites)
      .set({ acceptedAt: new Date() })
      .where(eq(workspaceInvites.id, invite.id));
  });

  return { workspaceSlug: workspace.slug };
}
