"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getWorkspaceMemberships } from "@luna/database";
import { requireSignedInUser, setActiveWorkspaceCookie } from "@/lib/workspace-auth";

export async function selectWorkspaceAction(formData: FormData) {
  const user = await requireSignedInUser();
  const workspaceId = z.string().uuid().safeParse(formData.get("workspaceId"));
  if (!workspaceId.success) redirect("/select-workspace");

  const memberships = await getWorkspaceMemberships(user.id);
  const membership = memberships.find((item) => item.workspaceId === workspaceId.data);
  if (!membership) redirect("/select-workspace");

  await setActiveWorkspaceCookie(membership.workspaceId);
  redirect("/chat");
}
