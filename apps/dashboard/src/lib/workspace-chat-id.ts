export function workspaceChatId(workspaceId: string, userId: string): string {
  return `luna-workspace-${workspaceId}-user-${userId}`;
}

export function isWorkspaceChatIdForMember(
  chatId: string,
  workspaceId: string,
  userId: string,
): boolean {
  return chatId === workspaceChatId(workspaceId, userId);
}
