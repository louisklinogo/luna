import { z } from "zod";

const inboundMessageSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  body: z.string().default(""),
  notifyName: z.string().optional(),
  self: z.enum(["in", "out"]).optional(),
  fromMe: z.boolean().optional(),
  type: z.string().optional(),
  isGroupMsg: z.boolean().optional(),
  isNotification: z.boolean().optional(),
});

export type InboundWhatsAppMessage = {
  providerMessageId: string;
  chatId: string;
  displayName: string;
  body: string;
};

export interface WhatsAppProvider {
  onMessage(handler: (message: InboundWhatsAppMessage) => Promise<void>): void;
  sendText(chatId: string, body: string): Promise<void>;
  close(reason?: string): Promise<void>;
}

export interface OpenWaClient {
  onMessage(handler: (message: unknown) => void | Promise<void>): void;
  sendText(chatId: string, body: string): Promise<unknown>;
  stop(reason?: string): Promise<void>;
}

export class OpenWaProvider implements WhatsAppProvider {
  constructor(private readonly client: OpenWaClient) {}

  onMessage(handler: (message: InboundWhatsAppMessage) => Promise<void>): void {
    this.client.onMessage(async (rawMessage) => {
      const parsed = inboundMessageSchema.safeParse(rawMessage);
      if (
        !parsed.success ||
        parsed.data.self === "out" ||
        parsed.data.fromMe === true ||
        parsed.data.isGroupMsg === true ||
        parsed.data.isNotification === true ||
        (parsed.data.type !== undefined && parsed.data.type !== "chat") ||
        parsed.data.from.endsWith("@g.us") ||
        parsed.data.from === "status@broadcast" ||
        parsed.data.body.trim().length === 0
      ) return;

      await handler({
        providerMessageId: parsed.data.id,
        chatId: parsed.data.from,
        displayName: parsed.data.notifyName?.trim() || "WhatsApp contact",
        body: parsed.data.body,
      });
    });
  }

  async sendText(chatId: string, body: string): Promise<void> {
    await this.client.sendText(chatId, body);
  }

  async close(reason = "WORKER_SHUTDOWN"): Promise<void> {
    await this.client.stop(reason);
  }
}
