"use server";

import {
  getWorkspaceConversationMessages,
  getWorkspaceConversationSummaries,
  getWorkspaceInboxMetrics,
  markWorkspaceConversationsRead,
} from "@luna/database";
import { z } from "zod";
import { requireCurrentWorkspace } from "@/lib/workspace-auth";

export async function getConversationMessagesAction(conversationId: unknown) {
  const parsedConversationId = z.string().uuid().safeParse(conversationId);
  if (!parsedConversationId.success) return null;

  const { user, workspace } = await requireCurrentWorkspace();
  return getWorkspaceConversationMessages(workspace.workspaceId, user.id, parsedConversationId.data);
}

export async function getWorkspaceInboxSnapshotAction() {
  const { user, workspace } = await requireCurrentWorkspace();
  const [conversations, metrics] = await Promise.all([
    getWorkspaceConversationSummaries(workspace.workspaceId, user.id),
    getWorkspaceInboxMetrics(workspace.workspaceId, user.id),
  ]);
  return { conversations, metrics };
}

export async function markAllConversationsReadAction() {
  const { user, workspace } = await requireCurrentWorkspace();
  await markWorkspaceConversationsRead(workspace.workspaceId, user.id);
}
