import "server-only";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getWorkspaceMemberships } from "@luna/database";
import { createAuth } from "@/lib/auth";

export const activeWorkspaceCookieName = "luna-active-workspace";

export async function getCurrentSession() {
  await connection();
  return createAuth().api.getSession({ headers: await headers() });
}

export async function requireSignedInUser() {
  const session = await getCurrentSession();
  if (!session) redirect("/sign-in");
  return session.user;
}

export async function requireCurrentWorkspace() {
  const user = await requireSignedInUser();
  const memberships = await getWorkspaceMemberships(user.id);

  if (memberships.length === 0) redirect("/onboarding");

  const activeWorkspaceId = (await cookies()).get(activeWorkspaceCookieName)?.value;
  const workspace = memberships.length === 1
    ? memberships[0]
    : memberships.find((membership) => membership.workspaceId === activeWorkspaceId);

  if (!workspace) redirect("/select-workspace");

  return { user, workspace };
}

export async function setActiveWorkspaceCookie(workspaceId: string) {
  (await cookies()).set(activeWorkspaceCookieName, workspaceId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}
