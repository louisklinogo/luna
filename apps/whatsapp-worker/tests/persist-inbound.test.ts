import { describe, expect, it, vi } from "vitest";

vi.mock("@luna/database", () => ({
  persistInboundMessage: vi.fn(),
}));

import { persistInboundMessage as storeInboundMessage } from "@luna/database";
import { persistInboundMessage } from "../src/persist-inbound.js";

describe("persistInboundMessage", () => {
  it("validates queue payloads and preserves the exact WhatsApp chat ID", async () => {
    vi.mocked(storeInboundMessage).mockResolvedValue(true);
    const input = {
      workspaceId: "00000000-0000-4000-8000-000000000001",
      providerMessageId: "provider-message-1",
      chatId: "opaque-user@lid",
      displayName: "Ada",
      body: "Hello",
    };

    await expect(persistInboundMessage(input)).resolves.toBe(true);
    expect(storeInboundMessage).toHaveBeenCalledWith(input);
  });

  it("rejects incomplete and non-tenant-scoped jobs before persistence", async () => {
    await expect(persistInboundMessage({
      providerMessageId: "provider-message-1",
      chatId: "opaque-user@lid",
      displayName: "Ada",
      body: "Hello",
    })).rejects.toThrow();
    expect(storeInboundMessage).not.toHaveBeenCalled();
  });
});
