import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDatabase } from "./client.js";
import { contacts, conversations, messages } from "./schema.js";

export interface InboundMessageRecord {
  workspaceId: string;
  providerMessageId: string;
  chatId: string;
  displayName: string;
  body: string;
}

export async function persistInboundMessage(message: InboundMessageRecord): Promise<boolean> {
  const db = getDatabase("direct");
  const now = new Date();

  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`inbound-message:${message.workspaceId}:${message.providerMessageId}`}, 0))`);

    const [existingMessage] = await tx
      .select({ id: messages.id })
      .from(messages)
      .where(and(
        eq(messages.workspaceId, message.workspaceId),
        eq(messages.providerMessageId, message.providerMessageId),
      ))
      .limit(1);

    if (existingMessage) return false;

    const incomingName = message.displayName.trim() || "WhatsApp contact";
    const [contact] = await tx
      .insert(contacts)
      .values({
        workspaceId: message.workspaceId,
        displayName: incomingName,
        whatsappChatId: message.chatId,
      })
      .onConflictDoUpdate({
        target: [contacts.workspaceId, contacts.whatsappChatId],
        set: {
          // Protect curated CRM names and verified fullName from being overwritten by WhatsApp pushnames
          displayName: sql`case
            when ${contacts.fullName} is not null and length(trim(${contacts.fullName})) > 0 then ${contacts.displayName}
            when ${contacts.displayName} <> 'WhatsApp contact' and length(trim(${contacts.displayName})) > 0 then ${contacts.displayName}
            else ${incomingName}
          end`,
        },
      })
      .returning({ id: contacts.id });

    if (!contact) throw new Error("Could not resolve the inbound message contact");

    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`inbound-contact:${message.workspaceId}:${contact.id}`}, 0))`);

    const [existingConversation] = await tx
      .select({ id: conversations.id })
      .from(conversations)
      .where(and(
        eq(conversations.workspaceId, message.workspaceId),
        eq(conversations.contactId, contact.id),
        inArray(conversations.status, ["open", "waiting"]),
      ))
      .orderBy(desc(conversations.lastMessageAt))
      .limit(1);

    const [conversation] = existingConversation
      ? [existingConversation]
      : await tx
          .insert(conversations)
          .values({ workspaceId: message.workspaceId, contactId: contact.id, lastMessageAt: now })
          .returning({ id: conversations.id });

    if (!conversation) throw new Error("Could not resolve the inbound message conversation");

    const [createdMessage] = await tx
      .insert(messages)
      .values({
        workspaceId: message.workspaceId,
        conversationId: conversation.id,
        providerMessageId: message.providerMessageId,
        direction: "inbound",
        body: message.body,
        sentAt: now,
      })
      .onConflictDoNothing()
      .returning({ id: messages.id });

    if (!createdMessage) return false;

    await tx
      .update(conversations)
      .set({ lastMessageAt: now, status: "open" })
      .where(and(
        eq(conversations.workspaceId, message.workspaceId),
        eq(conversations.id, conversation.id),
      ));

    return true;
  });
}
