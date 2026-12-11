import { PwaChat } from "@/components/pwa-chat";
import { requireCurrentWorkspace } from "@/lib/workspace-auth";
import { workspaceChatId } from "@/lib/workspace-chat-id";

export default async function ChatPage() {
  const { user, workspace } = await requireCurrentWorkspace();

  return (
    <PwaChat
      chatId={workspaceChatId(workspace.workspaceId, user.id)}
      memberName={user.name}
      workspaceName={workspace.name}
      workspaceTimezone={workspace.timezone}
    />
  );
}
