import { persistInboundMessage as storeInboundMessage } from "@luna/database";
import { z } from "zod";

const inboundJobSchema = z.object({
  workspaceId: z.string().uuid(),
  providerMessageId: z.string().min(1),
  chatId: z.string().min(1),
  displayName: z.string().min(1),
  body: z.string(),
});

export async function persistInboundMessage(input: unknown): Promise<boolean> {
  return storeInboundMessage(inboundJobSchema.parse(input));
}
