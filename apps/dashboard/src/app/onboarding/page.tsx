import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getWorkspaceMemberships } from "@luna/database";
import { WorkspaceSetupForm } from "@/components/onboarding/workspace-setup-form";
import { requireSignedInUser } from "@/lib/workspace-auth";

function OnboardingLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <p role="status" className="text-sm text-muted-foreground">Loading business setup...</p>
    </main>
  );
}

async function WorkspaceOnboarding() {
  const user = await requireSignedInUser();
  const memberships = await getWorkspaceMemberships(user.id);

  if (memberships.length > 0) redirect(memberships.length === 1 ? "/chat" : "/select-workspace");

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <section className="w-full max-w-[480px] rounded-none border border-border bg-card p-6 shadow-xs sm:p-8">
        <div className="mb-6 flex flex-col gap-2">
          <p className="text-xs font-semibold text-muted-foreground">WORKSPACE SETUP</p>
          <h1 className="text-xl font-medium text-foreground">Tell us about your business</h1>
          <p className="text-sm text-muted-foreground">These details set the workspace name and appointment time zone.</p>
        </div>
        <WorkspaceSetupForm />
      </section>
    </main>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<OnboardingLoading />}>
      <WorkspaceOnboarding />
    </Suspense>
  );
}
