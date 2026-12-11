import { z } from "zod";

const staffChatContextSchema = z.object({
  workspaceId: z.string().uuid(),
  workspaceName: z.string().min(1).max(120),
  memberId: z.string().min(1).max(200),
});

type StaffChatContext = z.infer<typeof staffChatContextSchema>;

const staffChatGrantSchema = staffChatContextSchema.extend({
  expiresAt: z.number().int(),
  signature: z.string().regex(/^[a-f0-9]{64}$/),
});

const encoder = new TextEncoder();
const STAFF_CHAT_GRANT_TTL_MS = 24 * 60 * 60_000;

function signedMessage(chatId: string, context: StaffChatContext, expiresAt: number) {
  return encoder.encode(JSON.stringify([
    "luna.staff-chat.v1", chatId, context.workspaceId, context.workspaceName, context.memberId, expiresAt,
  ]));
}

function signingKey(secret: string) {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signStaffChatGrant(chatId: string, context: StaffChatContext, secret: string) {
  const expiresAt = Date.now() + STAFF_CHAT_GRANT_TTL_MS;
  const bytes = await crypto.subtle.sign("HMAC", await signingKey(secret), signedMessage(chatId, context, expiresAt));
  const signature = Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return { ...context, expiresAt, signature };
}

export async function verifyStaffChatGrant(chatId: string, input: unknown, secret: string): Promise<StaffChatContext> {
  const parsed = staffChatGrantSchema.safeParse(input);
  if (!parsed.success || parsed.data.expiresAt <= Date.now()) throw new Error("Staff chat authorization expired or invalid");
  const { expiresAt, signature, ...context } = parsed.data;
  const bytes = Uint8Array.from(signature.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
  if (!await crypto.subtle.verify("HMAC", await signingKey(secret), bytes, signedMessage(chatId, context, expiresAt))) {
    throw new Error("Staff chat authorization expired or invalid");
  }
  return context;
}
