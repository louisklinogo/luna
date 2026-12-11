import { expect, it } from "vitest";
import { signStaffChatGrant, verifyStaffChatGrant } from "../src/chat-context.js";

it("accepts a signed chat grant and rejects missing, changed, or expired context", async () => {
  const context = {
    workspaceId: "54ade99a-e9fe-4b7c-b1a3-c3de9831b478",
    workspaceName: "Test workspace",
    memberId: "test-member",
  };
  const grant = await signStaffChatGrant("chat-1", context, "test-secret");

  await expect(verifyStaffChatGrant("chat-1", grant, "test-secret")).resolves.toEqual(context);
  await expect(verifyStaffChatGrant("chat-1", undefined, "test-secret")).rejects.toThrow();
  await expect(verifyStaffChatGrant("chat-2", grant, "test-secret")).rejects.toThrow();
  await expect(verifyStaffChatGrant("chat-1", { ...grant, memberId: "other-member" }, "test-secret")).rejects.toThrow();
  await expect(verifyStaffChatGrant("chat-1", { ...grant, expiresAt: 0 }, "test-secret")).rejects.toThrow();
});
