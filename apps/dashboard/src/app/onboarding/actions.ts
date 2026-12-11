"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createWorkspaceForAdmin } from "@luna/database";
import { requireSignedInUser, setActiveWorkspaceCookie } from "@/lib/workspace-auth";

const workspaceSchema = z.object({
  workspaceName: z.string().trim().min(1, "Enter your business name.").max(120, "Use 120 characters or fewer."),
  industry: z.string().trim().min(1, "Enter your business type.").max(120, "Use 120 characters or fewer."),
  timezone: z.string().trim().min(1, "Enter your time zone.").max(80).refine((timezone) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: timezone });
      return true;
    } catch {
      return false;
    }
  }, "Enter a valid IANA time zone, such as Africa/Accra."),
});

export type WorkspaceSetupState = { error: string | null };

export async function createWorkspaceAction(
  _previousState: WorkspaceSetupState,
  formData: FormData,
): Promise<WorkspaceSetupState> {
  const user = await requireSignedInUser();
  const parsed = workspaceSchema.safeParse({
    workspaceName: formData.get("workspaceName"),
    industry: formData.get("industry"),
    timezone: formData.get("timezone"),
  });

  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your business details." };

  let workspace;
  try {
    workspace = await createWorkspaceForAdmin({
      userId: user.id,
      name: parsed.data.workspaceName,
      industry: parsed.data.industry,
      timezone: parsed.data.timezone,
    });
  } catch (error) {
    console.error("Workspace creation failed", error);
    return { error: "We couldn't create your workspace. Try again in a moment." };
  }

  await setActiveWorkspaceCookie(workspace.workspaceId);
  redirect("/chat");
}
