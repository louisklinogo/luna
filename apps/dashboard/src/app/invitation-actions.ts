"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { acceptWorkspaceInvitation } from "@luna/database";
import { requireSignedInUser, setActiveWorkspaceCookie } from "@/lib/workspace-auth";
import { hashWorkspaceInvitationToken, isWorkspaceInvitationToken } from "@/lib/workspace-invitation-token";

export async function acceptWorkspaceInvitationAction(formData: FormData): Promise<never> {
  const token = z.string().refine(isWorkspaceInvitationToken).safeParse(formData.get("token"));
  if (!token.success) redirect("/invite/invalid");

  const user = await requireSignedInUser();
  let workspaceId: string;
  try {
    ({ workspaceId } = await acceptWorkspaceInvitation({
      tokenHash: hashWorkspaceInvitationToken(token.data),
      userId: user.id,
    }));
  } catch (error) {
    const reason = error instanceof Error && error.message.includes("already a workspace member")
      ? "member"
      : "expired";
    redirect(`/invite/${token.data}?error=${reason}`);
  }

  await setActiveWorkspaceCookie(workspaceId);
  redirect("/chat");
}
