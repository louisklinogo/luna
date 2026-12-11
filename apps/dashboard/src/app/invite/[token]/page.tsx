import Link from "next/link";
import { acceptWorkspaceInvitationAction } from "@/app/invitation-actions";
import { Button, ButtonLink } from "@/components/workspace-button";
import { getCurrentSession } from "@/lib/workspace-auth";
import { getWorkspaceInvitationByTokenHash } from "@luna/database";
import { hashWorkspaceInvitationToken, isWorkspaceInvitationToken } from "@/lib/workspace-invitation-token";
import { SignOutForInvitation } from "@/components/auth/sign-out-for-invitation";

export const instant = false;

const invitationRoleLabels = {
  owner: "Owner",
  manager: "Manager",
} as const;

export default async function WorkspaceInvitationPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const session = await getCurrentSession();
  const isValidToken = isWorkspaceInvitationToken(token);
  const invitation = isValidToken
    ? await getWorkspaceInvitationByTokenHash(hashWorkspaceInvitationToken(token))
    : null;
  const invitationIsActive = invitation?.isActive === true;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <section className="w-full max-w-[480px] rounded-none border border-border bg-card p-6 shadow-xs sm:p-8">
        <p className="text-xs font-semibold text-muted-foreground">LUNA INVITATION</p>
        {invitationIsActive && invitation ? (
          <>
            <h1 className="mt-2 text-xl font-medium text-foreground">Join {invitation.workspaceName}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {invitation.inviteeName ? `This invitation is for ${invitation.inviteeName}. ` : ""}
              Your workspace role will be {invitationRoleLabels[invitation.role]}.
            </p>
            {error === "expired" ? (
              <p role="alert" className="mt-4 text-sm text-destructive">
                This invitation could not be accepted. Ask the workspace owner for a fresh link.
              </p>
            ) : null}
            {error === "member" ? (
              <p role="alert" className="mt-4 text-sm text-destructive">
                This account already belongs to the workspace. Ask the owner if you need a different role.
              </p>
            ) : null}
            {session ? (
              <form action={acceptWorkspaceInvitationAction} className="mt-6">
                <input type="hidden" name="token" value={token} />
                <Button type="submit" className="w-full">Join workspace</Button>
              </form>
            ) : (
              <div className="mt-6 flex flex-col gap-3">
                <ButtonLink
                  href={`/sign-in?callbackURL=${encodeURIComponent(`/invite/${token}`)}`}
                >
                  Sign in to accept
                </ButtonLink>
                <Link
                  href={`/sign-up?callbackURL=${encodeURIComponent(`/invite/${token}`)}`}
                  className="text-center text-sm text-muted-foreground underline"
                >
                  Create an account
                </Link>
              </div>
            )}
          </>
        ) : (
          <>
            <h1 className="mt-2 text-xl font-medium text-foreground">Invitation unavailable</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              This link has expired, was already used, or was cancelled. Ask the workspace owner for a new one.
            </p>
            {session ? <SignOutForInvitation /> : (
              <ButtonLink href="/sign-in" variant="secondary" className="mt-6 w-full">
                Sign in to Luna
              </ButtonLink>
            )}
          </>
        )}
      </section>
    </main>
  );
}
