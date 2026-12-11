import { and, asc, eq } from "drizzle-orm";
import { getDatabase } from "./client.js";
import {
  users,
  workspaceMembers,
  workspaceWhatsAppConnections,
  workspaces,
} from "./schema.js";

export type WorkspaceMembership = {
  workspaceId: string;
  name: string;
  industry: string;
  timezone: string;
  role: "owner" | "admin" | "member";
};

export type WorkspaceProfileInput = Pick<WorkspaceMembership, "name" | "industry" | "timezone">;

export type WorkspaceWhatsAppConnectionRecord = {
  workspaceId: string;
  status: "disconnected" | "connecting" | "pairing" | "connected" | "error";
  phoneNumber: string | null;
  pairingQrCodeDataUrl: string | null;
  pairingQrExpiresAt: Date | null;
  lastError: string | null;
  connectRequestedAt: Date | null;
  workerHeartbeatAt: Date | null;
  connectedAt: Date | null;
  updatedAt: Date;
};

export async function updateWorkspaceProfileForMember(
  userId: string,
  workspaceId: string,
  input: WorkspaceProfileInput,
): Promise<WorkspaceMembership> {
  return getDatabase().transaction(async (tx) => {
    const [membership] = await tx
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(and(
        eq(workspaceMembers.userId, userId),
        eq(workspaceMembers.workspaceId, workspaceId),
      ))
      .for("update")
      .limit(1);
    if (!membership || (membership.role !== "owner" && membership.role !== "admin")) {
      throw new Error("Only workspace owners and admins can make this change");
    }

    const [workspace] = await tx
      .update(workspaces)
      .set(input)
      .where(eq(workspaces.id, workspaceId))
      .returning({
        workspaceId: workspaces.id,
        name: workspaces.name,
        industry: workspaces.industry,
        timezone: workspaces.timezone,
      });

    if (!workspace) throw new Error("Workspace not found");
    return { ...workspace, role: membership.role };
  });
}

export async function getWorkspaceWhatsAppConnection(
  workspaceId: string,
  connection: "pooled" | "direct" = "pooled",
): Promise<WorkspaceWhatsAppConnectionRecord | null> {
  const [record] = await getDatabase(connection)
    .select()
    .from(workspaceWhatsAppConnections)
    .where(eq(workspaceWhatsAppConnections.workspaceId, workspaceId))
    .limit(1);

  return record ?? null;
}

export async function requestWorkspaceWhatsAppConnection(userId: string, workspaceId: string) {
  return getDatabase().transaction(async (tx) => {
    const [membership] = await tx
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(and(
        eq(workspaceMembers.userId, userId),
        eq(workspaceMembers.workspaceId, workspaceId),
      ))
      .for("update")
      .limit(1);
    if (!membership || (membership.role !== "owner" && membership.role !== "admin")) {
      throw new Error("Only workspace owners and admins can make this change");
    }

    const now = new Date();
    const [record] = await tx
      .insert(workspaceWhatsAppConnections)
      .values({
        workspaceId,
        status: "connecting",
        phoneNumber: null,
        pairingQrCodeDataUrl: null,
        pairingQrExpiresAt: null,
        lastError: null,
        connectRequestedAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: workspaceWhatsAppConnections.workspaceId,
        set: {
          status: "connecting",
          pairingQrCodeDataUrl: null,
          pairingQrExpiresAt: null,
          lastError: null,
          connectRequestedAt: now,
          connectedAt: null,
          updatedAt: now,
        },
      })
      .returning();

    return record;
  });
}

export async function updateWorkspaceWhatsAppConnection(
  workspaceId: string,
  input: Pick<WorkspaceWhatsAppConnectionRecord,
    "status" | "phoneNumber" | "pairingQrCodeDataUrl" | "pairingQrExpiresAt" | "lastError" | "connectedAt"
  >,
  connection: "pooled" | "direct" = "direct",
): Promise<WorkspaceWhatsAppConnectionRecord> {
  const database = getDatabase(connection);
  const now = new Date();
  const [record] = await database
    .insert(workspaceWhatsAppConnections)
    .values({ workspaceId, ...input, updatedAt: now })
    .onConflictDoUpdate({
      target: workspaceWhatsAppConnections.workspaceId,
      set: { ...input, updatedAt: now },
    })
    .returning();

  return record;
}

export async function heartbeatWorkspaceWhatsAppWorker(
  workspaceId: string,
  connection: "pooled" | "direct" = "direct",
): Promise<void> {
  const database = getDatabase(connection);
  const now = new Date();
  await database
    .insert(workspaceWhatsAppConnections)
    .values({
      workspaceId,
      status: "disconnected",
      workerHeartbeatAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: workspaceWhatsAppConnections.workspaceId,
      set: { workerHeartbeatAt: now },
    });
}

export async function getWorkspaceMemberships(userId: string): Promise<WorkspaceMembership[]> {
  return getDatabase()
    .select({
      workspaceId: workspaces.id,
      name: workspaces.name,
      industry: workspaces.industry,
      timezone: workspaces.timezone,
      role: workspaceMembers.role,
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(eq(workspaceMembers.userId, userId))
    .orderBy(asc(workspaceMembers.createdAt));
}

export async function createWorkspaceForAdmin(input: {
  userId: string;
  name: string;
  industry: string;
  timezone: string;
}): Promise<WorkspaceMembership> {
  return getDatabase().transaction(async (tx) => {
    const [user] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, input.userId))
      .for("update")
      .limit(1);

    if (!user) throw new Error("Cannot create a workspace for a missing user");

    const [existing] = await tx
      .select({
        workspaceId: workspaces.id,
        name: workspaces.name,
        industry: workspaces.industry,
        timezone: workspaces.timezone,
        role: workspaceMembers.role,
      })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
      .where(eq(workspaceMembers.userId, input.userId))
      .orderBy(asc(workspaceMembers.createdAt))
      .limit(1);

    if (existing) return existing;

    const [workspace] = await tx
      .insert(workspaces)
      .values({
        name: input.name,
        industry: input.industry,
        timezone: input.timezone,
      })
      .returning({
        workspaceId: workspaces.id,
        name: workspaces.name,
        industry: workspaces.industry,
        timezone: workspaces.timezone,
      });

    await tx.insert(workspaceMembers).values({
      workspaceId: workspace.workspaceId,
      userId: input.userId,
      role: "admin",
    });

    return { ...workspace, role: "admin" };
  });
}

export async function hasWorkspaceMembership(userId: string, workspaceId: string): Promise<boolean> {
  const [membership] = await getDatabase()
    .select({ id: workspaceMembers.id })
    .from(workspaceMembers)
    .where(and(
      eq(workspaceMembers.userId, userId),
      eq(workspaceMembers.workspaceId, workspaceId),
    ))
    .limit(1);

  return membership !== undefined;
}
