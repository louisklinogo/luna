import { describe, expect, it, vi } from "vitest";
import { OpenWaProvider, type OpenWaClient } from "../src/provider.js";

function fakeClient(): OpenWaClient & { emit: (message: unknown) => Promise<void> } {
  let onMessage: ((message: unknown) => void | Promise<void>) | undefined;
  return {
    onMessage(handler) {
      onMessage = handler;
    },
    async sendText() {},
    async stop() {},
    async emit(message) {
      await onMessage?.(message);
    },
  };
}

describe("OpenWaProvider", () => {
  it("validates and translates inbound messages at the provider boundary", async () => {
    const client = fakeClient();
    const provider = new OpenWaProvider(client);
    const handleMessage = vi.fn(async () => {});
    provider.onMessage(handleMessage);

    await client.emit({
      id: "provider-1",
      from: "opaque-user@lid",
      body: "Hello",
      notifyName: "  Ada  ",
      self: "in",
      fromMe: false,
      type: "chat",
    });
    await client.emit({ id: 4, from: null, body: "invalid" });

    expect(handleMessage).toHaveBeenCalledTimes(1);
    expect(handleMessage).toHaveBeenCalledWith({
      providerMessageId: "provider-1",
      chatId: "opaque-user@lid",
      displayName: "Ada",
      body: "Hello",
    });
  });

  it("ignores outgoing, group, broadcast, and bodyless messages", async () => {
    const client = fakeClient();
    const provider = new OpenWaProvider(client);
    const handleMessage = vi.fn(async () => {});
    provider.onMessage(handleMessage);

    await client.emit({ id: "outbound", from: "15551234567@c.us", body: "Sent", self: "out" });
    await client.emit({ id: "from-me", from: "15551234567@c.us", body: "Sent", fromMe: true });
    await client.emit({ id: "group", from: "123@g.us", body: "Group", isGroupMsg: true });
    await client.emit({ id: "status", from: "status@broadcast", body: "Status" });
    await client.emit({ id: "media", from: "15551234567@c.us", body: "" });
    await client.emit({ id: "caption", from: "15551234567@c.us", body: "Caption", type: "image" });
    await client.emit({ id: "notification", from: "15551234567@c.us", body: "Event", isNotification: true });

    expect(handleMessage).not.toHaveBeenCalled();
  });

  it("forwards sends and closes to the OpenWA client", async () => {
    const client = fakeClient();
    const sendText = vi.spyOn(client, "sendText");
    const stop = vi.spyOn(client, "stop");
    const provider = new OpenWaProvider(client);

    await provider.sendText("opaque-user@lid", "Appointment confirmed");
    await provider.close();

    expect(sendText).toHaveBeenCalledWith("opaque-user@lid", "Appointment confirmed");
    expect(stop).toHaveBeenCalledWith("WORKER_SHUTDOWN");
  });
});
