"use server";

import {
  createWorkspaceInvitation,
  getWorkspaceWhatsAppConnection,
  requestWorkspaceWhatsAppConnection,
  revokeWorkspaceInvitation,
  updateWorkspaceProfileForMember,
} from "@luna/database";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireCurrentWorkspace } from "@/lib/workspace-auth";
import {
  createWorkspaceInvitationToken,
  hashWorkspaceInvitationToken,
  workspaceInvitationLifetimeMs,
} from "@/lib/workspace-invitation-token";

const workspaceProfileSchema = z.object({
  name: z.string().trim().min(1, "Enter a business name.").max(120),
  industry: z.string().trim().min(1, "Enter a business type.").max(120),
  timezone: z.string().trim().min(1, "Enter a time zone.").max(80).refine((timezone) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: timezone });
      return true;
    } catch {
      return false;
    }
  }, "Enter a valid IANA time zone."),
});

const workspaceInvitationSchema = z.object({
  inviteeName: z.string().trim().max(120).optional().or(z.literal("")),
  role: z.enum(["owner", "manager"]),
});

const invitationIdSchema = z.string().uuid();

export async function createWorkspaceInvitationAction(input: unknown) {
  const parsed = workspaceInvitationSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Enter a name and choose an invitation role." };

  const { user, workspace } = await requireCurrentWorkspace();
  if (workspace.role !== "owner" && workspace.role !== "admin") {
    return { ok: false as const, message: "Only workspace owners and admins can invite people." };
  }

  const appBaseUrl = process.env.BETTER_AUTH_URL;
  if (!appBaseUrl) return { ok: false as const, message: "The Luna app address is not configured." };
  let inviteBaseUrl: URL;
  try {
    inviteBaseUrl = new URL(appBaseUrl);
  } catch {
    return { ok: false as const, message: "The Luna app address is not configured correctly." };
  }

  const token = createWorkspaceInvitationToken();
  try {
    const invitation = await createWorkspaceInvitation({
      workspaceId: workspace.workspaceId,
      invitedByUserId: user.id,
      inviteeName: parsed.data.inviteeName || null,
      role: parsed.data.role,
      tokenHash: hashWorkspaceInvitationToken(token),
      expiresAt: new Date(Date.now() + workspaceInvitationLifetimeMs),
    });
    const inviteUrl = new URL(`/invite/${token}`, inviteBaseUrl).toString();
    revalidatePath("/settings");
    return { ok: true as const, inviteUrl, invitation };
  } catch (error) {
    return {
      ok: false as const,
      message: error instanceof Error && error.message.includes("owners and admins")
        ? error.message
        : "Could not create the invitation. Try again.",
    };
  }
}

export async function revokeWorkspaceInvitationAction(input: unknown) {
  const parsedId = invitationIdSchema.safeParse(input);
  if (!parsedId.success) return { ok: false as const, message: "That invitation could not be found." };

  const { user, workspace } = await requireCurrentWorkspace();
  try {
    await revokeWorkspaceInvitation({
      workspaceId: workspace.workspaceId,
      actorUserId: user.id,
      invitationId: parsedId.data,
    });
    revalidatePath("/settings");
    return { ok: true as const };
  } catch {
    return { ok: false as const, message: "Could not cancel the invitation. Try again." };
  }
}

export async function saveWorkspaceProfileAction(input: unknown) {
  const parsed = workspaceProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, message: parsed.error.issues[0]?.message ?? "Check the business profile." };
  }

  const { user, workspace } = await requireCurrentWorkspace();
  try {
    const updatedWorkspace = await updateWorkspaceProfileForMember(
      user.id,
      workspace.workspaceId,
      parsed.data,
    );
    return {
      ok: true as const,
      workspace: {
        name: updatedWorkspace.name,
        industry: updatedWorkspace.industry,
        timezone: updatedWorkspace.timezone,
      },
    };
  } catch (error) {
    return {
      ok: false as const,
      message: error instanceof Error && error.message.includes("owners and admins")
        ? error.message
        : "Could not save the business profile. Try again.",
    };
  }
}

export async function requestWhatsAppConnectionAction() {
  const { user, workspace } = await requireCurrentWorkspace();
  try {
    const connection = await requestWorkspaceWhatsAppConnection(user.id, workspace.workspaceId);
    const workerIsOnline = connection.workerHeartbeatAt !== null
      && Date.now() - connection.workerHeartbeatAt.getTime() < 30_000;
    return {
      ok: true as const,
      connection,
      message: workerIsOnline
        ? "Connection requested. The WhatsApp service will start pairing shortly."
        : "Connection request saved. It will start when the WhatsApp service is running.",
    };
  } catch (error) {
    return {
      ok: false as const,
      message: error instanceof Error && error.message.includes("owners and admins")
        ? error.message
        : "Could not start the WhatsApp connection. Try again.",
    };
  }
}

export async function getWhatsAppConnectionAction() {
  const { workspace } = await requireCurrentWorkspace();
  let connection;
  try {
    connection = await getWorkspaceWhatsAppConnection(workspace.workspaceId);
  } catch {
    return { available: false as const };
  }
  if (!connection) return { available: true as const, connection: null };

  const mayManageConnection = workspace.role === "owner" || workspace.role === "admin";
  const hasLivePairingCode = connection.pairingQrExpiresAt !== null
    && connection.pairingQrExpiresAt.getTime() > Date.now();

  return {
    available: true as const,
    connection: {
      ...connection,
      pairingQrCodeDataUrl: mayManageConnection && hasLivePairingCode
        ? connection.pairingQrCodeDataUrl
        : null,
    },
  };
}
