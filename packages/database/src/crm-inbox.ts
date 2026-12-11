import { and, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { getDatabase } from "./client.js";
import { contacts, conversationReadStates, conversations, messages } from "./schema.js";

export interface WorkspaceContactRecord {
  id: string;
  displayName: string;
  fullName: string | null;
  phone: string | null;
  email: string | null;
  whatsappChatId: string | null;
  labels: string[];
  notes: string | null;
  outreachConsent: boolean;
  lastOutreachAt: string | null;
  createdAt: string;
}

export interface ConversationSummaryRecord {
  id: string;
  contactId: string;
  displayName: string;
  phone: string | null;
  labels: string[];
  status: "open" | "waiting" | "closed";
  preview: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
}

export interface ConversationMessageRecord {
  id: string;
  sender: "customer" | "team";
  body: string;
  sentAt: string;
}

export interface WorkspaceInboxMetricsRecord {
  contactCount: number;
  conversationCount: number;
  activeConversationCount: number;
  recentConversationCount: number;
  unreadMessageCount: number;
}

export async function getWorkspaceContacts(workspaceId: string): Promise<WorkspaceContactRecord[]> {
  const rows = await getDatabase()
    .select({
      id: contacts.id,
      displayName: contacts.displayName,
      fullName: contacts.fullName,
      phone: contacts.phone,
      email: contacts.email,
      whatsappChatId: contacts.whatsappChatId,
      labels: contacts.labels,
      notes: contacts.notes,
      outreachConsent: contacts.outreachConsent,
      lastOutreachAt: contacts.lastOutreachAt,
      createdAt: contacts.createdAt,
    })
    .from(contacts)
    .where(eq(contacts.workspaceId, workspaceId))
    .orderBy(desc(contacts.createdAt), desc(contacts.id))
    .limit(1000);

  return rows.map((row) => ({
    ...row,
    displayName: row.fullName || row.displayName,
    lastOutreachAt: row.lastOutreachAt ? row.lastOutreachAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function createWorkspaceContact(
  workspaceId: string,
  input: {
    fullName: string;
    phone?: string | null;
    email?: string | null;
    labels?: string[];
    notes?: string | null;
    outreachConsent?: boolean;
  },
): Promise<WorkspaceContactRecord> {
  const cleanName = input.fullName.trim();
  const cleanPhone = input.phone?.trim() || null;
  const digits = cleanPhone ? cleanPhone.replace(/\D/g, "") : "";
  const whatsappChatId = digits.length >= 9 ? `${digits}@c.us` : null;

  const [inserted] = await getDatabase()
    .insert(contacts)
    .values({
      workspaceId,
      displayName: cleanName,
      fullName: cleanName,
      phone: cleanPhone,
      email: input.email?.trim() || null,
      whatsappChatId,
      labels: input.labels ?? ["VIP"],
      notes: input.notes?.trim() || null,
      outreachConsent: input.outreachConsent ?? false,
    })
    .returning();

  if (!inserted) {
    throw new Error("Failed to create contact");
  }

  return {
    id: inserted.id,
    displayName: inserted.fullName || inserted.displayName,
    fullName: inserted.fullName,
    phone: inserted.phone,
    email: inserted.email,
    whatsappChatId: inserted.whatsappChatId,
    labels: inserted.labels,
    notes: inserted.notes,
    outreachConsent: inserted.outreachConsent,
    lastOutreachAt: inserted.lastOutreachAt ? inserted.lastOutreachAt.toISOString() : null,
    createdAt: inserted.createdAt.toISOString(),
  };
}

export async function updateWorkspaceContactProfile(
  workspaceId: string,
  contactId: string,
  patch: {
    fullName?: string | null;
    phone?: string | null;
    email?: string | null;
    labels?: string[];
    notes?: string | null;
    outreachConsent?: boolean;
  },
): Promise<boolean> {
  const payload: Record<string, unknown> = {};
  if (patch.fullName !== undefined) {
    const clean = patch.fullName?.trim() || null;
    payload.fullName = clean;
    if (clean) payload.displayName = clean;
  }
  if (patch.phone !== undefined) payload.phone = patch.phone?.trim() || null;
  if (patch.email !== undefined) payload.email = patch.email?.trim() || null;
  if (patch.labels !== undefined) payload.labels = patch.labels;
  if (patch.notes !== undefined) payload.notes = patch.notes?.trim() || null;
  if (patch.outreachConsent !== undefined) payload.outreachConsent = patch.outreachConsent;

  if (Object.keys(payload).length === 0) return false;

  const updated = await getDatabase()
    .update(contacts)
    .set(payload)
    .where(and(eq(contacts.workspaceId, workspaceId), eq(contacts.id, contactId)))
    .returning({ id: contacts.id });

  return updated.length > 0;
}

export async function recordOutboundConversationMessage(
  workspaceId: string,
  input: {
    conversationId?: string | null;
    contactId?: string | null;
    body: string;
    isOutreach?: boolean;
  },
): Promise<{
  conversationId: string;
  contactId: string;
  whatsappChatId: string | null;
  phone: string | null;
  message: ConversationMessageRecord;
}> {
  return getDatabase().transaction(async (tx) => {
    let targetConversationId = input.conversationId ?? null;
    let targetContactId = input.contactId ?? null;

    if (targetConversationId) {
      const [conv] = await tx
        .select({ id: conversations.id, contactId: conversations.contactId })
        .from(conversations)
        .where(and(eq(conversations.workspaceId, workspaceId), eq(conversations.id, targetConversationId)))
        .limit(1);
      if (!conv) throw new Error("Conversation not found in workspace");
      targetContactId = conv.contactId;
    } else if (targetContactId) {
      const [existingConv] = await tx
        .select({ id: conversations.id })
        .from(conversations)
        .where(and(eq(conversations.workspaceId, workspaceId), eq(conversations.contactId, targetContactId)))
        .orderBy(desc(conversations.lastMessageAt))
        .limit(1);

      if (existingConv) {
        targetConversationId = existingConv.id;
      } else {
        const [createdConv] = await tx
          .insert(conversations)
          .values({
            workspaceId,
            contactId: targetContactId,
            status: "open",
            lastMessageAt: new Date(),
          })
          .returning({ id: conversations.id });
        if (!createdConv) throw new Error("Failed to create conversation");
        targetConversationId = createdConv.id;
      }
    } else {
      throw new Error("Either conversationId or contactId is required");
    }

    const [contact] = await tx
      .select({
        id: contacts.id,
        whatsappChatId: contacts.whatsappChatId,
        phone: contacts.phone,
      })
      .from(contacts)
      .where(and(eq(contacts.workspaceId, workspaceId), eq(contacts.id, targetContactId)))
      .limit(1);

    if (!contact) throw new Error("Contact not found in workspace");

    const now = new Date();
    const [insertedMessage] = await tx
      .insert(messages)
      .values({
        workspaceId,
        conversationId: targetConversationId,
        direction: "outbound",
        body: input.body.trim(),
        sentAt: now,
      })
      .returning({
        id: messages.id,
        body: messages.body,
        sentAt: messages.sentAt,
      });

    if (!insertedMessage) throw new Error("Failed to insert outbound message");

    await tx
      .update(conversations)
      .set({ lastMessageAt: now, status: "open" })
      .where(and(eq(conversations.workspaceId, workspaceId), eq(conversations.id, targetConversationId)));

    if (input.isOutreach) {
      await tx
        .update(contacts)
        .set({ lastOutreachAt: now })
        .where(and(eq(contacts.workspaceId, workspaceId), eq(contacts.id, contact.id)));
    }

    return {
      conversationId: targetConversationId,
      contactId: contact.id,
      whatsappChatId: contact.whatsappChatId,
      phone: contact.phone,
      message: {
        id: insertedMessage.id,
        sender: "team",
        body: insertedMessage.body,
        sentAt: insertedMessage.sentAt.toISOString(),
      },
    };
  });
}

export async function getWorkspaceInboxMetrics(
  workspaceId: string,
  userId: string,
): Promise<WorkspaceInboxMetricsRecord> {
  const db = getDatabase();
  const [contactRows, conversationRows, unreadRows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(contacts)
      .where(eq(contacts.workspaceId, workspaceId)),
    db
      .select({
        count: sql<number>`count(*)`.mapWith(Number),
        activeCount: sql<number>`count(*) filter (where ${conversations.status} in ('open', 'waiting'))`.mapWith(Number),
        recentCount: sql<number>`count(*) filter (where ${conversations.createdAt} >= now() - interval '7 days')`.mapWith(Number),
      })
      .from(conversations)
      .where(eq(conversations.workspaceId, workspaceId)),
    db
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(messages)
      .leftJoin(conversationReadStates, and(
        eq(conversationReadStates.workspaceId, messages.workspaceId),
        eq(conversationReadStates.conversationId, messages.conversationId),
        eq(conversationReadStates.userId, userId),
      ))
      .where(and(
        eq(messages.workspaceId, workspaceId),
        eq(messages.direction, "inbound"),
        or(isNull(conversationReadStates.lastReadAt), gt(messages.sentAt, conversationReadStates.lastReadAt)),
      )),
  ]);

  return {
    contactCount: contactRows[0]?.count ?? 0,
    conversationCount: conversationRows[0]?.count ?? 0,
    activeConversationCount: conversationRows[0]?.activeCount ?? 0,
    recentConversationCount: conversationRows[0]?.recentCount ?? 0,
    unreadMessageCount: unreadRows[0]?.count ?? 0,
  };
}

export async function getWorkspaceConversationSummaries(
  workspaceId: string,
  userId: string,
  limit = 100,
): Promise<ConversationSummaryRecord[]> {
  const db = getDatabase();
  const latestMessages = db
    .select({
      conversationId: messages.conversationId,
      body: messages.body,
      sentAt: messages.sentAt,
      position: sql<number>`row_number() over (partition by ${messages.conversationId} order by ${messages.sentAt} desc, ${messages.id} desc)`.as("position"),
    })
    .from(messages)
    .where(eq(messages.workspaceId, workspaceId))
    .as("latest_messages");

  const [rows, unreadRows] = await Promise.all([
    db
      .select({
        id: conversations.id,
        contactId: contacts.id,
        displayName: contacts.displayName,
        phone: contacts.phone,
        labels: contacts.labels,
        status: conversations.status,
        preview: latestMessages.body,
        lastMessageAt: latestMessages.sentAt,
      })
      .from(conversations)
      .innerJoin(contacts, and(
        eq(contacts.workspaceId, conversations.workspaceId),
        eq(contacts.id, conversations.contactId),
      ))
      .leftJoin(latestMessages, and(
        eq(latestMessages.conversationId, conversations.id),
        eq(latestMessages.position, 1),
      ))
      .where(eq(conversations.workspaceId, workspaceId))
      .orderBy(desc(conversations.lastMessageAt), desc(conversations.createdAt))
      .limit(limit),
    db
      .select({
        conversationId: messages.conversationId,
        unreadCount: sql<number>`count(*)`.mapWith(Number),
      })
      .from(messages)
      .leftJoin(conversationReadStates, and(
        eq(conversationReadStates.workspaceId, messages.workspaceId),
        eq(conversationReadStates.conversationId, messages.conversationId),
        eq(conversationReadStates.userId, userId),
      ))
      .where(and(
        eq(messages.workspaceId, workspaceId),
        eq(messages.direction, "inbound"),
        or(isNull(conversationReadStates.lastReadAt), gt(messages.sentAt, conversationReadStates.lastReadAt)),
      ))
      .groupBy(messages.conversationId),
  ]);

  const unreadByConversation = new Map(unreadRows.map((row) => [row.conversationId, row.unreadCount]));
  return rows.map((row) => ({
    ...row,
    preview: row.preview ?? null,
    lastMessageAt: row.lastMessageAt?.toISOString() ?? null,
    unreadCount: unreadByConversation.get(row.id) ?? 0,
  }));
}

export async function getWorkspaceConversationMessages(
  workspaceId: string,
  userId: string,
  conversationId: string,
): Promise<{ messages: ConversationMessageRecord[]; unreadCount: number } | null> {
  return getDatabase().transaction(async (tx) => {
    const [conversation] = await tx
      .select({ id: conversations.id })
      .from(conversations)
      .where(and(
        eq(conversations.workspaceId, workspaceId),
        eq(conversations.id, conversationId),
      ))
      .limit(1);

    if (!conversation) return null;

    const rows = await tx
      .select({
        id: messages.id,
        direction: messages.direction,
        body: messages.body,
        sentAt: messages.sentAt,
      })
      .from(messages)
      .where(and(
        eq(messages.workspaceId, workspaceId),
        eq(messages.conversationId, conversationId),
      ))
      .orderBy(desc(messages.sentAt), desc(messages.id))
      .limit(100);

    const latestReadAt = rows[0]?.sentAt;
    if (latestReadAt) {
      await tx
        .insert(conversationReadStates)
        .values({ workspaceId, conversationId, userId, lastReadAt: latestReadAt })
        .onConflictDoUpdate({
          target: [conversationReadStates.workspaceId, conversationReadStates.conversationId, conversationReadStates.userId],
          set: { lastReadAt: sql`greatest(${conversationReadStates.lastReadAt}, excluded.last_read_at)` },
        });
    }

    const [unread] = await tx
      .select({ unreadCount: sql<number>`count(*)`.mapWith(Number) })
      .from(messages)
      .leftJoin(conversationReadStates, and(
        eq(conversationReadStates.workspaceId, messages.workspaceId),
        eq(conversationReadStates.conversationId, messages.conversationId),
        eq(conversationReadStates.userId, userId),
      ))
      .where(and(
        eq(messages.workspaceId, workspaceId),
        eq(messages.conversationId, conversationId),
        eq(messages.direction, "inbound"),
        or(isNull(conversationReadStates.lastReadAt), gt(messages.sentAt, conversationReadStates.lastReadAt)),
      ));

    return {
      messages: rows.reverse().map((message) => ({
        id: message.id,
        sender: message.direction === "inbound" ? "customer" : "team",
        body: message.body,
        sentAt: message.sentAt.toISOString(),
      })),
      unreadCount: unread?.unreadCount ?? 0,
    };
  });
}

export async function markWorkspaceConversationsRead(workspaceId: string, userId: string): Promise<void> {
  await getDatabase().transaction(async (tx) => {
    const latestMessages = await tx
      .select({ conversationId: messages.conversationId, lastReadAt: sql<Date>`max(${messages.sentAt})` })
      .from(messages)
      .innerJoin(conversations, and(
        eq(conversations.workspaceId, messages.workspaceId),
        eq(conversations.id, messages.conversationId),
      ))
      .where(eq(messages.workspaceId, workspaceId))
      .groupBy(messages.conversationId);

    if (latestMessages.length === 0) return;

    await tx
      .insert(conversationReadStates)
      .values(latestMessages.map((message) => ({
        workspaceId,
        conversationId: message.conversationId,
        userId,
        lastReadAt: message.lastReadAt,
      })))
      .onConflictDoUpdate({
        target: [conversationReadStates.workspaceId, conversationReadStates.conversationId, conversationReadStates.userId],
        set: { lastReadAt: sql`greatest(${conversationReadStates.lastReadAt}, excluded.last_read_at)` },
      });
  });
}
