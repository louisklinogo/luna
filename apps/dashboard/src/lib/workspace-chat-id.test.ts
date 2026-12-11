import { describe, expect, it } from "vitest";
import { isWorkspaceChatIdForMember, workspaceChatId } from "./workspace-chat-id";

describe("workspace chat IDs", () => {
  it("keeps a member's chat separate from other members and workspaces", () => {
    const chatId = workspaceChatId("workspace-a", "member-a");

    expect(isWorkspaceChatIdForMember(chatId, "workspace-a", "member-a")).toBe(true);
    expect(isWorkspaceChatIdForMember(chatId, "workspace-a", "member-b")).toBe(false);
    expect(isWorkspaceChatIdForMember(chatId, "workspace-b", "member-a")).toBe(false);
  });
});
