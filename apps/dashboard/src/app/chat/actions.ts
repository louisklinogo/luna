"use server";

import { auth } from "@trigger.dev/sdk";
import { chat } from "@trigger.dev/sdk/ai";
import { signStaffChatGrant } from "@luna/domain";
import { z } from "zod";
import { requireCurrentWorkspace } from "@/lib/workspace-auth";
import { isWorkspaceChatIdForMember, workspaceChatId } from "@/lib/workspace-chat-id";

const startAgentSession = chat.createStartSessionAction("luna-pwa-agent");
const chatIdSchema = z.string().min(1).max(200);

async function requireOwnChatId(value: unknown) {
  const chatId = chatIdSchema.parse(value);
  const { user, workspace } = await requireCurrentWorkspace();
  if (!isWorkspaceChatIdForMember(chatId, workspace.workspaceId, user.id)) {
    throw new Error("You cannot access this chat");
  }
  return { chatId, user, workspace };
}

export async function startWorkspaceChatSession(input: unknown) {
  const parsed = z.object({ chatId: chatIdSchema }).safeParse(input);
  if (!parsed.success) throw new Error("Invalid chat session");

  const clientData = await authorizeWorkspaceChatMessage(parsed.data.chatId);
  return startAgentSession({
    chatId: parsed.data.chatId,
    clientData,
  });
}

export async function authorizeWorkspaceChatMessage(value: unknown) {
  const { chatId, user, workspace } = await requireOwnChatId(value);
  const secret = process.env.LUNA_CHAT_SIGNING_SECRET;
  if (!secret) throw new Error("Staff chat is not configured");
  return signStaffChatGrant(chatId, {
    workspaceId: workspace.workspaceId,
    workspaceName: workspace.name,
    memberId: user.id,
  }, secret);
}

export async function mintWorkspaceChatToken(value: unknown): Promise<string> {
  const { user, workspace } = await requireOwnChatId(value);
  const expectedChatId = workspaceChatId(workspace.workspaceId, user.id);
  return auth.createPublicToken({
    scopes: {
      read: { sessions: expectedChatId },
      write: { sessions: expectedChatId },
    },
    expirationTime: "5m",
  });
}
