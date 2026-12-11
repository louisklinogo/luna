import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getWorkspaceMemberships } from "@luna/database";
import { Button } from "@/components/workspace-button";
import { requireSignedInUser } from "@/lib/workspace-auth";
import { selectWorkspaceAction } from "./actions";

function WorkspaceSelectionLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <p role="status" className="text-sm text-muted-foreground">Loading your workspaces...</p>
    </main>
  );
}

async function WorkspaceSelection() {
  const user = await requireSignedInUser();
  const memberships = await getWorkspaceMemberships(user.id);

  if (memberships.length === 0) redirect("/onboarding");
  if (memberships.length === 1) redirect("/chat");

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <section className="w-full max-w-[560px] rounded-none border border-border bg-card p-6 shadow-xs sm:p-8">
        <div className="mb-6 flex flex-col gap-2">
          <p className="text-xs font-semibold text-muted-foreground">LUNA WORKSPACE</p>
          <h1 className="text-xl font-medium text-foreground">Choose a workspace</h1>
          <p className="text-sm text-muted-foreground">Select the business you want to manage.</p>
        </div>
        <div className="flex flex-col">
          {memberships.map((membership) => (
            <form
              key={membership.workspaceId}
              action={selectWorkspaceAction}
              className="flex items-center justify-between gap-4 border-b border-border py-4 last:border-b-0"
            >
              <input type="hidden" name="workspaceId" value={membership.workspaceId} />
              <div className="flex min-w-0 flex-col gap-1">
                <span className="truncate text-sm font-medium text-foreground">{membership.name}</span>
                <span className="truncate text-sm text-muted-foreground">{membership.industry}</span>
              </div>
              <Button type="submit" variant="secondary" size="small">Open</Button>
            </form>
          ))}
        </div>
      </section>
    </main>
  );
}

export default function SelectWorkspacePage() {
  return (
    <Suspense fallback={<WorkspaceSelectionLoading />}>
      <WorkspaceSelection />
    </Suspense>
  );
}
