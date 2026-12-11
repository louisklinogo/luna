import { Suspense } from "react";
import type { ReactNode } from "react";
import { getWorkspaceConversationSummaries, getWorkspaceInboxMetrics } from "@luna/database";
import { WorkspaceDataProvider } from "@/components/workspace-data-provider";
import { WorkspaceShell } from "@/components/workspace-shell";
import { WorkspaceDemoProvider } from "@/components/workspace-demo-provider";
import { requireCurrentWorkspace } from "@/lib/workspace-auth";

function WorkspaceLoading() {
  return (
    <div role="status" aria-label="Loading workspace" className="flex h-dvh min-w-0 overflow-hidden bg-background">
      <aside className="hidden w-12 shrink-0 flex-col items-center gap-3 border-r bg-sidebar px-1.5 py-3 lg:flex">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="size-8 animate-pulse rounded-sm bg-muted" />
        ))}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center justify-between border-b px-4">
          <div className="h-4 w-32 animate-pulse rounded-sm bg-muted" />
          <div className="flex gap-2">
            <div className="size-7 animate-pulse rounded-sm bg-muted" />
            <div className="size-7 animate-pulse rounded-sm bg-muted" />
          </div>
        </header>
        <main className="flex-1 p-5 md:p-8">
          <div className="h-5 w-36 animate-pulse rounded-sm bg-muted" />
          <div className="mt-6 h-40 animate-pulse rounded-sm bg-muted/60" />
        </main>
      </div>
    </div>
  );
}

async function AuthenticatedWorkspace({ children }: { children: ReactNode }) {
  const { user, workspace } = await requireCurrentWorkspace();
  const [conversations, metrics] = await Promise.all([
    getWorkspaceConversationSummaries(workspace.workspaceId, user.id),
    getWorkspaceInboxMetrics(workspace.workspaceId, user.id),
  ]);

  return (
    <WorkspaceDemoProvider>
      <WorkspaceDataProvider
        key={workspace.workspaceId}
        workspaceName={workspace.name}
        initialConversations={conversations}
        initialMetrics={metrics}
      >
        <WorkspaceShell
          workspaceName={workspace.name}
          userName={user.name}
          userEmail={user.email}
          canReadFinance={workspace.role === "owner" || workspace.role === "admin"}
        >
          {children}
        </WorkspaceShell>
      </WorkspaceDataProvider>
    </WorkspaceDemoProvider>
  );
}

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<WorkspaceLoading />}>
      <AuthenticatedWorkspace>{children}</AuthenticatedWorkspace>
    </Suspense>
  );
}
