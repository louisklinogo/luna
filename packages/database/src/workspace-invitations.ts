import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { getDatabase } from "./client.js";
import {
  users,
  workspaceInvitations,
  workspaceMembers,
  workspaces,
  workspaceInvitationRole,
} from "./schema.js";

export type WorkspaceInvitationRole = typeof workspaceInvitationRole.enumValues[number];

export type WorkspaceTeamMemberRecord = {
  userId: string;
  name: string;
  email: string;
  role: "owner" | "admin" | "member";
  joinedAt: Date;
};

export type WorkspaceInvitationRecord = {
  id: string;
  workspaceId: string;
  workspaceName: string;
  inviteeName: string | null;
  role: WorkspaceInvitationRole;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
};

export async function getWorkspaceTeamMembers(workspaceId: string): Promise<WorkspaceTeamMemberRecord[]> {
  return getDatabase()
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      role: workspaceMembers.role,
      joinedAt: workspaceMembers.createdAt,
    })
    .from(workspaceMembers)
    .innerJoin(users, eq(workspaceMembers.userId, users.id))
    .where(eq(workspaceMembers.workspaceId, workspaceId))
    .orderBy(asc(workspaceMembers.createdAt));
}

export async function getWorkspaceInvitations(workspaceId: string): Promise<WorkspaceInvitationRecord[]> {
  const now = new Date();
  return getDatabase()
    .select({
      id: workspaceInvitations.id,
      workspaceId: workspaceInvitations.workspaceId,
      workspaceName: workspaces.name,
      inviteeName: workspaceInvitations.inviteeName,
      role: workspaceInvitations.role,
      expiresAt: workspaceInvitations.expiresAt,
      acceptedAt: workspaceInvitations.acceptedAt,
      revokedAt: workspaceInvitations.revokedAt,
      createdAt: workspaceInvitations.createdAt,
    })
    .from(workspaceInvitations)
    .innerJoin(workspaces, eq(workspaceInvitations.workspaceId, workspaces.id))
    .where(and(
      eq(workspaceInvitations.workspaceId, workspaceId),
      isNull(workspaceInvitations.acceptedAt),
      isNull(workspaceInvitations.revokedAt),
      gt(workspaceInvitations.expiresAt, now),
    ))
    .orderBy(asc(workspaceInvitations.createdAt));
}

export async function getWorkspaceInvitationByTokenHash(tokenHash: string, now = new Date()) {
  const [invitation] = await getDatabase()
    .select({
      id: workspaceInvitations.id,
      workspaceId: workspaceInvitations.workspaceId,
      workspaceName: workspaces.name,
      inviteeName: workspaceInvitations.inviteeName,
      role: workspaceInvitations.role,
      expiresAt: workspaceInvitations.expiresAt,
      acceptedAt: workspaceInvitations.acceptedAt,
      revokedAt: workspaceInvitations.revokedAt,
    })
    .from(workspaceInvitations)
    .innerJoin(workspaces, eq(workspaceInvitations.workspaceId, workspaces.id))
    .where(eq(workspaceInvitations.tokenHash, tokenHash))
    .limit(1);

  if (!invitation) return null;

  return {
    ...invitation,
    isActive: invitation.acceptedAt === null
      && invitation.revokedAt === null
      && invitation.expiresAt.getTime() > now.getTime(),
  };
}

export async function createWorkspaceInvitation(input: {
  workspaceId: string;
  invitedByUserId: string;
  inviteeName: string | null;
  role: WorkspaceInvitationRole;
  tokenHash: string;
  expiresAt: Date;
}) {
  const now = new Date();

  return getDatabase().transaction(async (tx) => {
    const [membership] = await tx
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(and(
        eq(workspaceMembers.userId, input.invitedByUserId),
        eq(workspaceMembers.workspaceId, input.workspaceId),
      ))
      .for("update")
      .limit(1);

    if (!membership || (membership.role !== "owner" && membership.role !== "admin")) {
      throw new Error("Only workspace owners and admins can invite people");
    }

    const [invitation] = await tx
      .insert(workspaceInvitations)
      .values({
        workspaceId: input.workspaceId,
        invitedByUserId: input.invitedByUserId,
        inviteeName: input.inviteeName?.trim() || null,
        role: input.role,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        acceptedByUserId: null,
        acceptedAt: null,
        revokedAt: null,
        createdAt: now,
      })
      .returning({
        id: workspaceInvitations.id,
        inviteeName: workspaceInvitations.inviteeName,
        role: workspaceInvitations.role,
        expiresAt: workspaceInvitations.expiresAt,
      });

    return invitation;
  });
}

export async function revokeWorkspaceInvitation(input: {
  workspaceId: string;
  actorUserId: string;
  invitationId: string;
}): Promise<void> {
  await getDatabase().transaction(async (tx) => {
    const [membership] = await tx
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(and(
        eq(workspaceMembers.userId, input.actorUserId),
        eq(workspaceMembers.workspaceId, input.workspaceId),
      ))
      .for("update")
      .limit(1);

    if (!membership || (membership.role !== "owner" && membership.role !== "admin")) {
      throw new Error("Only workspace owners and admins can manage invitations");
    }

    await tx
      .update(workspaceInvitations)
      .set({ revokedAt: new Date() })
      .where(and(
        eq(workspaceInvitations.id, input.invitationId),
        eq(workspaceInvitations.workspaceId, input.workspaceId),
        isNull(workspaceInvitations.acceptedAt),
        isNull(workspaceInvitations.revokedAt),
      ));
  });
}

export async function acceptWorkspaceInvitation(input: {
  tokenHash: string;
  userId: string;
}): Promise<{ workspaceId: string; role: "owner" | "member" }> {
  const now = new Date();

  return getDatabase().transaction(async (tx) => {
    const [invitation] = await tx
      .select({
        id: workspaceInvitations.id,
        workspaceId: workspaceInvitations.workspaceId,
        role: workspaceInvitations.role,
      })
      .from(workspaceInvitations)
      .where(and(
        eq(workspaceInvitations.tokenHash, input.tokenHash),
        gt(workspaceInvitations.expiresAt, now),
        isNull(workspaceInvitations.acceptedAt),
        isNull(workspaceInvitations.revokedAt),
      ))
      .for("update")
      .limit(1);

    if (!invitation) throw new Error("This invitation is no longer available");

    const role = invitation.role === "owner" ? "owner" : "member";
    const [membership] = await tx
      .insert(workspaceMembers)
      .values({ workspaceId: invitation.workspaceId, userId: input.userId, role })
      .onConflictDoNothing({ target: [workspaceMembers.workspaceId, workspaceMembers.userId] })
      .returning({ userId: workspaceMembers.userId });

    if (!membership) throw new Error("This account is already a workspace member");

    await tx
      .update(workspaceInvitations)
      .set({ acceptedByUserId: input.userId, acceptedAt: now })
      .where(eq(workspaceInvitations.id, invitation.id));

    return { workspaceId: invitation.workspaceId, role };
  });
}
