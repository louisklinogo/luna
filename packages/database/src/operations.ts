import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, gt, isNotNull, isNull } from "drizzle-orm";
import {
  appointmentCreateActionKind,
  appointmentProposalSchema,
  taskCreateActionKind,
  taskCreateProposalSchema,
  taskUpdateActionKind,
  taskUpdateProposalSchema,
} from "@luna/domain";
import { getDatabase } from "./client.js";
import {
  appointments,
  availabilityBlocks,
  contacts,
  orders,
  pendingActions,
  staffChannelLinks,
  tasks,
  users,
  workspaceMembers,
} from "./schema.js";

export type AppointmentStatusValue = "requested" | "confirmed" | "cancelled" | "completed";
export type AvailabilityBlockKindValue = "unavailable" | "fitting_window" | "travel" | "production_focus";
export type TaskStatusValue = "open" | "in_progress" | "done" | "cancelled";
export type TaskPriorityValue = "low" | "normal" | "high" | "urgent";
export type PendingActionStatusValue = "pending" | "confirmed" | "rejected" | "expired";

type DatabaseTransaction = Parameters<Parameters<ReturnType<typeof getDatabase>["transaction"]>[0]>[0];

export interface AppointmentRecord {
  id: string;
  workspaceId: string;
  contactId: string;
  contactName: string;
  contactPhone: string | null;
  catalogItemId: string | null;
  serviceName: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatusValue;
  notes: string | null;
  partySize: number;
  createdAt: string;
}

export interface AppointmentInput {
  contactId: string;
  catalogItemId?: string | null;
  serviceName: string;
  startsAt: Date | string;
  endsAt?: Date | string | null;
  status?: AppointmentStatusValue;
  notes?: string | null;
  partySize?: number;
}

export interface AvailabilityBlockRecord {
  id: string;
  workspaceId: string;
  userId: string | null;
  kind: AvailabilityBlockKindValue;
  title: string;
  startsAt: string;
  endsAt: string;
  notes: string | null;
  createdAt: string;
}

export interface AvailabilityBlockInput {
  userId?: string | null;
  kind?: AvailabilityBlockKindValue;
  title: string;
  startsAt: Date | string;
  endsAt: Date | string;
  notes?: string | null;
}

export interface TaskRecord {
  id: string;
  workspaceId: string;
  contactId: string | null;
  contactName: string | null;
  conversationId: string | null;
  orderId: string | null;
  orderNumber: string | null;
  assignedTo: string | null;
  assigneeName: string | null;
  title: string;
  description: string | null;
  status: TaskStatusValue;
  priority: TaskPriorityValue;
  dueAt: string | null;
  completedAt: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskInput {
  contactId?: string | null;
  conversationId?: string | null;
  orderId?: string | null;
  assignedTo?: string | null;
  title: string;
  description?: string | null;
  status?: TaskStatusValue;
  priority?: TaskPriorityValue;
  dueAt?: Date | string | null;
  createdBy?: string | null;
}

export interface PendingActionRecord {
  id: string;
  workspaceId: string;
  proposedByUserId: string;
  channel: string;
  actionKind: string;
  summary: string;
  payload: Record<string, unknown>;
  status: PendingActionStatusValue;
  resolvedByUserId: string | null;
  resolvedAt: string | null;
  resultRef: string | null;
  expiresAt: string;
  createdAt: string;
}

export type ConfirmAppointmentProposalResult =
  | { status: "confirmed" | "already_confirmed"; appointmentId: string }
  | { status: "expired" | "already_resolved" | "not_found" | "unsupported" };

export type ConfirmTaskProposalResult =
  | { status: "confirmed" | "already_confirmed"; taskId: string }
  | { status: "expired" | "already_resolved" | "not_found" | "unsupported" | "task_not_found" };

export interface StaffChannelLinkRecord {
  id: string;
  workspaceId: string;
  userId: string;
  userName: string | null;
  userEmail: string | null;
  provider: "telegram";
  externalChatId: string;
  externalUsername: string | null;
  pairingCode: string | null;
  pairingExpiresAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function toOptionalDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

// ── Appointments ─────────────────────────────────────────────────────────────

export async function listWorkspaceAppointments(workspaceId: string, limit = 300): Promise<AppointmentRecord[]> {
  const rows = await getDatabase()
    .select({
      id: appointments.id,
      workspaceId: appointments.workspaceId,
      contactId: appointments.contactId,
      contactFullName: contacts.fullName,
      contactDisplayName: contacts.displayName,
      contactPhone: contacts.phone,
      catalogItemId: appointments.catalogItemId,
      serviceName: appointments.serviceName,
      startsAt: appointments.startsAt,
      endsAt: appointments.endsAt,
      status: appointments.status,
      notes: appointments.notes,
      partySize: appointments.partySize,
      createdAt: appointments.createdAt,
    })
    .from(appointments)
    .innerJoin(contacts, and(eq(contacts.workspaceId, appointments.workspaceId), eq(contacts.id, appointments.contactId)))
    .where(eq(appointments.workspaceId, workspaceId))
    .orderBy(asc(appointments.startsAt), desc(appointments.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    workspaceId: row.workspaceId,
    contactId: row.contactId,
    contactName: row.contactFullName || row.contactDisplayName,
    contactPhone: row.contactPhone ?? null,
    catalogItemId: row.catalogItemId,
    serviceName: row.serviceName,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    status: row.status,
    notes: row.notes,
    partySize: row.partySize,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function createWorkspaceAppointment(workspaceId: string, input: AppointmentInput): Promise<AppointmentRecord> {
  const startsAt = toDate(input.startsAt);
  const endsAt = toOptionalDate(input.endsAt) ?? new Date(startsAt.getTime() + 45 * 60_000);

  const [inserted] = await getDatabase()
    .insert(appointments)
    .values({
      workspaceId,
      contactId: input.contactId,
      catalogItemId: input.catalogItemId ?? null,
      serviceName: input.serviceName.trim(),
      startsAt,
      endsAt,
      status: input.status ?? "confirmed",
      notes: input.notes?.trim() || null,
      partySize: Math.max(1, Math.trunc(input.partySize ?? 1)),
    })
    .returning();

  if (!inserted) throw new Error("Failed to create appointment");

  return {
    id: inserted.id,
    workspaceId: inserted.workspaceId,
    contactId: inserted.contactId,
    contactName: "Client",
    contactPhone: null,
    catalogItemId: inserted.catalogItemId,
    serviceName: inserted.serviceName,
    startsAt: inserted.startsAt.toISOString(),
    endsAt: inserted.endsAt.toISOString(),
    status: inserted.status,
    notes: inserted.notes,
    partySize: inserted.partySize,
    createdAt: inserted.createdAt.toISOString(),
  };
}

export async function updateWorkspaceAppointment(
  workspaceId: string,
  appointmentId: string,
  patch: Partial<AppointmentInput>,
): Promise<boolean> {
  const payload: Record<string, unknown> = {};
  if (patch.serviceName !== undefined) payload.serviceName = patch.serviceName.trim();
  if (patch.startsAt !== undefined) payload.startsAt = toDate(patch.startsAt);
  if (patch.endsAt !== undefined && patch.endsAt !== null) payload.endsAt = toDate(patch.endsAt);
  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.notes !== undefined) payload.notes = patch.notes?.trim() || null;
  if (patch.partySize !== undefined) payload.partySize = Math.max(1, Math.trunc(patch.partySize));

  if (Object.keys(payload).length === 0) return false;

  const updated = await getDatabase()
    .update(appointments)
    .set(payload)
    .where(and(eq(appointments.workspaceId, workspaceId), eq(appointments.id, appointmentId)))
    .returning({ id: appointments.id });

  return updated.length > 0;
}

export async function deleteWorkspaceAppointment(workspaceId: string, appointmentId: string): Promise<boolean> {
  const deleted = await getDatabase()
    .delete(appointments)
    .where(and(eq(appointments.workspaceId, workspaceId), eq(appointments.id, appointmentId)))
    .returning({ id: appointments.id });

  return deleted.length > 0;
}

// ── Availability Blocks ──────────────────────────────────────────────────────

export async function listWorkspaceAvailabilityBlocks(workspaceId: string, limit = 200): Promise<AvailabilityBlockRecord[]> {
  const rows = await getDatabase()
    .select()
    .from(availabilityBlocks)
    .where(eq(availabilityBlocks.workspaceId, workspaceId))
    .orderBy(asc(availabilityBlocks.startsAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    workspaceId: row.workspaceId,
    userId: row.userId,
    kind: row.kind,
    title: row.title,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function createWorkspaceAvailabilityBlock(
  workspaceId: string,
  input: AvailabilityBlockInput,
): Promise<AvailabilityBlockRecord> {
  const [inserted] = await getDatabase()
    .insert(availabilityBlocks)
    .values({
      workspaceId,
      userId: input.userId ?? null,
      kind: input.kind ?? "unavailable",
      title: input.title.trim(),
      startsAt: toDate(input.startsAt),
      endsAt: toDate(input.endsAt),
      notes: input.notes?.trim() || null,
    })
    .returning();

  if (!inserted) throw new Error("Failed to create availability block");

  return {
    id: inserted.id,
    workspaceId: inserted.workspaceId,
    userId: inserted.userId,
    kind: inserted.kind,
    title: inserted.title,
    startsAt: inserted.startsAt.toISOString(),
    endsAt: inserted.endsAt.toISOString(),
    notes: inserted.notes,
    createdAt: inserted.createdAt.toISOString(),
  };
}

export async function deleteWorkspaceAvailabilityBlock(workspaceId: string, blockId: string): Promise<boolean> {
  const deleted = await getDatabase()
    .delete(availabilityBlocks)
    .where(and(eq(availabilityBlocks.workspaceId, workspaceId), eq(availabilityBlocks.id, blockId)))
    .returning({ id: availabilityBlocks.id });

  return deleted.length > 0;
}

// ── Tasks ────────────────────────────────────────────────────────────────────

export async function listWorkspaceTasks(workspaceId: string, limit = 300): Promise<TaskRecord[]> {
  const rows = await getDatabase()
    .select({
      id: tasks.id,
      workspaceId: tasks.workspaceId,
      contactId: tasks.contactId,
      contactFullName: contacts.fullName,
      contactDisplayName: contacts.displayName,
      conversationId: tasks.conversationId,
      orderId: tasks.orderId,
      orderNumber: orders.orderNumber,
      assignedTo: tasks.assignedTo,
      assigneeName: users.name,
      title: tasks.title,
      description: tasks.description,
      status: tasks.status,
      priority: tasks.priority,
      dueAt: tasks.dueAt,
      completedAt: tasks.completedAt,
      createdBy: tasks.createdBy,
      createdAt: tasks.createdAt,
      updatedAt: tasks.updatedAt,
    })
    .from(tasks)
    .leftJoin(contacts, and(eq(contacts.workspaceId, tasks.workspaceId), eq(contacts.id, tasks.contactId)))
    .leftJoin(orders, and(eq(orders.workspaceId, tasks.workspaceId), eq(orders.id, tasks.orderId)))
    .leftJoin(users, eq(users.id, tasks.assignedTo))
    .where(eq(tasks.workspaceId, workspaceId))
    .orderBy(asc(tasks.status), asc(tasks.dueAt), desc(tasks.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    workspaceId: row.workspaceId,
    contactId: row.contactId,
    contactName: row.contactFullName || row.contactDisplayName || null,
    conversationId: row.conversationId,
    orderId: row.orderId,
    orderNumber: row.orderNumber ?? null,
    assignedTo: row.assignedTo,
    assigneeName: row.assigneeName ?? null,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    dueAt: row.dueAt ? row.dueAt.toISOString() : null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function createWorkspaceTask(workspaceId: string, input: TaskInput): Promise<TaskRecord> {
  const now = new Date();
  const status = input.status ?? "open";
  const [inserted] = await getDatabase()
    .insert(tasks)
    .values({
      workspaceId,
      contactId: input.contactId ?? null,
      conversationId: input.conversationId ?? null,
      orderId: input.orderId ?? null,
      assignedTo: input.assignedTo ?? null,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      status,
      priority: input.priority ?? "normal",
      dueAt: toOptionalDate(input.dueAt),
      completedAt: status === "done" ? now : null,
      createdBy: input.createdBy ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  if (!inserted) throw new Error("Failed to create task");

  return {
    id: inserted.id,
    workspaceId: inserted.workspaceId,
    contactId: inserted.contactId,
    contactName: null,
    conversationId: inserted.conversationId,
    orderId: inserted.orderId,
    orderNumber: null,
    assignedTo: inserted.assignedTo,
    assigneeName: null,
    title: inserted.title,
    description: inserted.description,
    status: inserted.status,
    priority: inserted.priority,
    dueAt: inserted.dueAt ? inserted.dueAt.toISOString() : null,
    completedAt: inserted.completedAt ? inserted.completedAt.toISOString() : null,
    createdBy: inserted.createdBy,
    createdAt: inserted.createdAt.toISOString(),
    updatedAt: inserted.updatedAt.toISOString(),
  };
}

export async function updateWorkspaceTask(
  workspaceId: string,
  taskId: string,
  patch: Partial<TaskInput>,
): Promise<boolean> {
  const now = new Date();
  const payload: Record<string, unknown> = { updatedAt: now };
  if (patch.title !== undefined) payload.title = patch.title.trim();
  if (patch.description !== undefined) payload.description = patch.description?.trim() || null;
  if (patch.assignedTo !== undefined) payload.assignedTo = patch.assignedTo || null;
  if (patch.priority !== undefined) payload.priority = patch.priority;
  if (patch.dueAt !== undefined) payload.dueAt = toOptionalDate(patch.dueAt);
  if (patch.status !== undefined) {
    payload.status = patch.status;
    payload.completedAt = patch.status === "done" ? now : null;
  }

  const updated = await getDatabase()
    .update(tasks)
    .set(payload)
    .where(and(eq(tasks.workspaceId, workspaceId), eq(tasks.id, taskId)))
    .returning({ id: tasks.id });

  return updated.length > 0;
}

export async function confirmWorkspaceTaskProposal(
  workspaceId: string,
  actionId: string,
  memberId: string,
): Promise<ConfirmTaskProposalResult> {
  return getDatabase().transaction(async (tx) => {
    const [membership] = await tx.select({ id: workspaceMembers.id })
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, memberId)))
      .for("update")
      .limit(1);
    if (!membership) throw new Error("Workspace membership is no longer active");

    const [action] = await tx.select()
      .from(pendingActions)
      .where(and(eq(pendingActions.workspaceId, workspaceId), eq(pendingActions.id, actionId)))
      .for("update")
      .limit(1);
    if (!action) return { status: "not_found" };
    if (action.actionKind !== taskCreateActionKind && action.actionKind !== taskUpdateActionKind) {
      return { status: "unsupported" };
    }
    if (action.status === "confirmed" && action.resultRef) {
      return { status: "already_confirmed", taskId: action.resultRef };
    }
    if (action.status !== "pending") return { status: "already_resolved" };

    const now = new Date();
    if (action.expiresAt <= now) {
      await tx.update(pendingActions)
        .set({ status: "expired", resolvedAt: now })
        .where(and(eq(pendingActions.workspaceId, workspaceId), eq(pendingActions.id, actionId)));
      return { status: "expired" };
    }

    let taskId: string;
    if (action.actionKind === taskCreateActionKind) {
      const proposal = taskCreateProposalSchema.parse(action.payload);
      await validateTaskReferences(tx, workspaceId, proposal.contactId, proposal.orderId, proposal.assignedTo);
      const [task] = await tx.insert(tasks).values({
        workspaceId,
        contactId: proposal.contactId ?? null,
        orderId: proposal.orderId ?? null,
        assignedTo: proposal.assignedTo ?? null,
        title: proposal.title,
        description: proposal.description ?? null,
        status: "open",
        priority: proposal.priority,
        dueAt: toOptionalDate(proposal.dueAt),
        completedAt: null,
        createdBy: memberId,
        createdAt: now,
        updatedAt: now,
      }).returning({ id: tasks.id });
      if (!task) throw new Error("Failed to create task from proposal");
      taskId = task.id;
    } else {
      const proposal = taskUpdateProposalSchema.parse(action.payload);
      const [existing] = await tx.select({ id: tasks.id })
        .from(tasks)
        .where(and(eq(tasks.workspaceId, workspaceId), eq(tasks.id, proposal.taskId)))
        .for("update")
        .limit(1);
      if (!existing) return { status: "task_not_found" };

      const changes = proposal.changes;
      await validateTaskReferences(tx, workspaceId, null, null, changes.assignedTo);
      const values: Partial<typeof tasks.$inferInsert> = { updatedAt: now };
      if (changes.title !== undefined) values.title = changes.title;
      if (changes.description !== undefined) values.description = changes.description;
      if (changes.assignedTo !== undefined) values.assignedTo = changes.assignedTo;
      if (changes.priority !== undefined) values.priority = changes.priority;
      if (changes.dueAt !== undefined || Object.hasOwn(changes, "dueAt")) {
        values.dueAt = toOptionalDate(changes.dueAt);
      }
      if (changes.status !== undefined) {
        values.status = changes.status;
        values.completedAt = changes.status === "done" ? now : null;
      }
      const [updated] = await tx.update(tasks)
        .set(values)
        .where(and(eq(tasks.workspaceId, workspaceId), eq(tasks.id, existing.id)))
        .returning({ id: tasks.id });
      if (!updated) throw new Error("Failed to update task from proposal");
      taskId = updated.id;
    }

    const [resolved] = await tx.update(pendingActions)
      .set({ status: "confirmed", resolvedByUserId: memberId, resolvedAt: now, resultRef: taskId })
      .where(and(
        eq(pendingActions.workspaceId, workspaceId),
        eq(pendingActions.id, actionId),
        eq(pendingActions.status, "pending"),
      ))
      .returning({ id: pendingActions.id });
    if (!resolved) throw new Error("Failed to resolve task proposal");
    return { status: "confirmed", taskId };
  });
}

async function validateTaskReferences(
  tx: DatabaseTransaction,
  workspaceId: string,
  contactId: string | null | undefined,
  orderId: string | null | undefined,
  assignedTo: string | null | undefined,
) {
  if (contactId) {
    const [contact] = await tx.select({ id: contacts.id })
      .from(contacts)
      .where(and(eq(contacts.workspaceId, workspaceId), eq(contacts.id, contactId)))
      .limit(1);
    if (!contact) throw new Error("Contact is not available in this workspace");
  }
  if (orderId) {
    const [order] = await tx.select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.workspaceId, workspaceId), eq(orders.id, orderId)))
      .limit(1);
    if (!order) throw new Error("Order is not available in this workspace");
  }
  if (assignedTo) {
    const [assignee] = await tx.select({ id: workspaceMembers.id })
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, assignedTo)))
      .for("update")
      .limit(1);
    if (!assignee) throw new Error("Assignee is not a member of this workspace");
  }
}

export async function deleteWorkspaceTask(workspaceId: string, taskId: string): Promise<boolean> {
  const deleted = await getDatabase()
    .delete(tasks)
    .where(and(eq(tasks.workspaceId, workspaceId), eq(tasks.id, taskId)))
    .returning({ id: tasks.id });

  return deleted.length > 0;
}

// ── Pending Actions (Human-in-the-loop Confirmation Gate) ───────────────────

export async function listWorkspacePendingActions(
  workspaceId: string,
  status: PendingActionStatusValue = "pending",
): Promise<PendingActionRecord[]> {
  const rows = await getDatabase()
    .select()
    .from(pendingActions)
    .where(and(eq(pendingActions.workspaceId, workspaceId), eq(pendingActions.status, status)))
    .orderBy(desc(pendingActions.createdAt))
    .limit(100);

  return rows.map((row) => ({
    id: row.id,
    workspaceId: row.workspaceId,
    proposedByUserId: row.proposedByUserId,
    channel: row.channel,
    actionKind: row.actionKind,
    summary: row.summary,
    payload: (row.payload ?? {}) as Record<string, unknown>,
    status: row.status,
    resolvedByUserId: row.resolvedByUserId,
    resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
    resultRef: row.resultRef,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function createWorkspacePendingAction(
  workspaceId: string,
  input: {
    proposedByUserId: string;
    channel?: string;
    actionKind: string;
    summary: string;
    payload: Record<string, unknown>;
    ttlMinutes?: number;
  },
): Promise<PendingActionRecord> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (input.ttlMinutes ?? 60) * 60_000);
  const [inserted] = await getDatabase()
    .insert(pendingActions)
    .values({
      workspaceId,
      proposedByUserId: input.proposedByUserId,
      channel: input.channel ?? "pwa",
      actionKind: input.actionKind,
      summary: input.summary,
      payload: input.payload,
      status: "pending",
      expiresAt,
      createdAt: now,
    })
    .returning();

  if (!inserted) throw new Error("Failed to create pending action");

  return {
    id: inserted.id,
    workspaceId: inserted.workspaceId,
    proposedByUserId: inserted.proposedByUserId,
    channel: inserted.channel,
    actionKind: inserted.actionKind,
    summary: inserted.summary,
    payload: (inserted.payload ?? {}) as Record<string, unknown>,
    status: inserted.status,
    resolvedByUserId: inserted.resolvedByUserId,
    resolvedAt: inserted.resolvedAt ? inserted.resolvedAt.toISOString() : null,
    resultRef: inserted.resultRef,
    expiresAt: inserted.expiresAt.toISOString(),
    createdAt: inserted.createdAt.toISOString(),
  };
}

export async function resolveWorkspacePendingAction(
  workspaceId: string,
  actionId: string,
  decision: "confirmed" | "rejected",
  resolvedByUserId: string,
  resultRef?: string | null,
  expectedActionKind?: string,
): Promise<PendingActionRecord | null> {
  const now = new Date();
  const [updated] = await getDatabase()
    .update(pendingActions)
    .set({
      status: decision,
      resolvedByUserId,
      resolvedAt: now,
      resultRef: resultRef ?? null,
    })
    .where(
      and(
        eq(pendingActions.workspaceId, workspaceId),
        eq(pendingActions.id, actionId),
        eq(pendingActions.status, "pending"),
        ...(expectedActionKind ? [eq(pendingActions.actionKind, expectedActionKind)] : []),
      ),
    )
    .returning();

  if (!updated) return null;

  return {
    id: updated.id,
    workspaceId: updated.workspaceId,
    proposedByUserId: updated.proposedByUserId,
    channel: updated.channel,
    actionKind: updated.actionKind,
    summary: updated.summary,
    payload: (updated.payload ?? {}) as Record<string, unknown>,
    status: updated.status,
    resolvedByUserId: updated.resolvedByUserId,
    resolvedAt: updated.resolvedAt ? updated.resolvedAt.toISOString() : null,
    resultRef: updated.resultRef,
    expiresAt: updated.expiresAt.toISOString(),
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function confirmWorkspaceAppointmentProposal(
  workspaceId: string,
  actionId: string,
  memberId: string,
): Promise<ConfirmAppointmentProposalResult> {
  return getDatabase().transaction(async (tx) => {
    const [membership] = await tx
      .select({ id: workspaceMembers.id })
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, memberId)))
      .for("update")
      .limit(1);
    if (!membership) throw new Error("Workspace membership is no longer active");

    const [action] = await tx
      .select()
      .from(pendingActions)
      .where(and(eq(pendingActions.workspaceId, workspaceId), eq(pendingActions.id, actionId)))
      .for("update")
      .limit(1);
    if (!action) return { status: "not_found" };
    if (action.actionKind !== appointmentCreateActionKind) return { status: "unsupported" };
    if (action.status === "confirmed" && action.resultRef) {
      return { status: "already_confirmed", appointmentId: action.resultRef };
    }
    if (action.status !== "pending") return { status: "already_resolved" };

    const now = new Date();
    if (action.expiresAt <= now) {
      await tx
        .update(pendingActions)
        .set({ status: "expired", resolvedAt: now })
        .where(and(eq(pendingActions.workspaceId, workspaceId), eq(pendingActions.id, actionId)));
      return { status: "expired" };
    }

    const proposal = appointmentProposalSchema.parse(action.payload);
    const [appointment] = await tx
      .insert(appointments)
      .values({
        workspaceId,
        contactId: proposal.contactId,
        catalogItemId: proposal.catalogItemId ?? null,
        serviceName: proposal.serviceName,
        startsAt: new Date(proposal.startsAt),
        endsAt: new Date(proposal.endsAt),
        status: "confirmed",
        notes: proposal.notes ?? null,
        partySize: proposal.partySize,
      })
      .returning({ id: appointments.id });
    if (!appointment) throw new Error("Failed to create appointment from proposal");

    const [resolved] = await tx
      .update(pendingActions)
      .set({ status: "confirmed", resolvedByUserId: memberId, resolvedAt: now, resultRef: appointment.id })
      .where(and(
        eq(pendingActions.workspaceId, workspaceId),
        eq(pendingActions.id, actionId),
        eq(pendingActions.status, "pending"),
      ))
      .returning({ id: pendingActions.id });
    if (!resolved) throw new Error("Failed to resolve appointment proposal");

    return { status: "confirmed", appointmentId: appointment.id };
  });
}

// ── Staff Channel Links (Telegram / Companion Bot Pairing) ───────────────────

export async function listWorkspaceStaffChannelLinks(workspaceId: string): Promise<StaffChannelLinkRecord[]> {
  const rows = await getDatabase()
    .select({
      id: staffChannelLinks.id,
      workspaceId: staffChannelLinks.workspaceId,
      userId: staffChannelLinks.userId,
      userName: users.name,
      userEmail: users.email,
      provider: staffChannelLinks.provider,
      externalChatId: staffChannelLinks.externalChatId,
      externalUsername: staffChannelLinks.externalUsername,
      pairingCode: staffChannelLinks.pairingCode,
      pairingExpiresAt: staffChannelLinks.pairingExpiresAt,
      verifiedAt: staffChannelLinks.verifiedAt,
      createdAt: staffChannelLinks.createdAt,
    })
    .from(staffChannelLinks)
    .leftJoin(users, eq(users.id, staffChannelLinks.userId))
    .where(eq(staffChannelLinks.workspaceId, workspaceId))
    .orderBy(desc(staffChannelLinks.createdAt));

  return rows.map((row) => ({
    id: row.id,
    workspaceId: row.workspaceId,
    userId: row.userId,
    userName: row.userName ?? null,
    userEmail: row.userEmail ?? null,
    provider: row.provider,
    externalChatId: row.externalChatId,
    externalUsername: row.externalUsername,
    pairingCode: row.pairingCode,
    pairingExpiresAt: row.pairingExpiresAt ? row.pairingExpiresAt.toISOString() : null,
    verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getVerifiedStaffChannelLink(
  provider: "telegram",
  externalChatId: string,
): Promise<{ workspaceId: string; userId: string } | null> {
  const [link] = await getDatabase()
    .select({
      workspaceId: staffChannelLinks.workspaceId,
      userId: staffChannelLinks.userId,
    })
    .from(staffChannelLinks)
    .where(
      and(
        eq(staffChannelLinks.provider, provider),
        eq(staffChannelLinks.externalChatId, externalChatId),
        isNotNull(staffChannelLinks.verifiedAt),
      ),
    )
    .limit(1);

  return link ?? null;
}

export async function createStaffPairingCode(
  workspaceId: string,
  userId: string,
  provider: "telegram" = "telegram",
): Promise<{ pairingCode: string; expiresAt: string }> {
  const pairingCode = `CMK-${randomBytes(3).toString("hex").toUpperCase()}`;
  const expiresAt = new Date(Date.now() + 15 * 60_000);
  const pendingChatId = `pending:${workspaceId}:${userId}:${pairingCode}`;

  await getDatabase()
    .insert(staffChannelLinks)
    .values({
      workspaceId,
      userId,
      provider,
      externalChatId: pendingChatId,
      pairingCode,
      pairingExpiresAt: expiresAt,
      verifiedAt: null,
    })
    .onConflictDoUpdate({
      target: [staffChannelLinks.workspaceId, staffChannelLinks.userId, staffChannelLinks.provider],
      set: {
        externalChatId: pendingChatId,
        externalUsername: null,
        pairingCode,
        pairingExpiresAt: expiresAt,
        verifiedAt: null,
      },
    });

  return { pairingCode, expiresAt: expiresAt.toISOString() };
}

export async function completeStaffPairing(
  provider: "telegram",
  externalChatId: string,
  externalUsername: string | null,
  pairingCode: string,
): Promise<{ workspaceId: string; userId: string } | null> {
  const now = new Date();
  const cleanCode = pairingCode.trim().toUpperCase();
  const [match] = await getDatabase()
    .select()
    .from(staffChannelLinks)
    .where(
      and(
        eq(staffChannelLinks.provider, provider),
        eq(staffChannelLinks.pairingCode, cleanCode),
        isNull(staffChannelLinks.verifiedAt),
        gt(staffChannelLinks.pairingExpiresAt, now),
      ),
    )
    .limit(1);

  if (!match) return null;

  await getDatabase()
    .update(staffChannelLinks)
    .set({
      externalChatId,
      externalUsername: externalUsername?.trim() || null,
      pairingCode: null,
      pairingExpiresAt: null,
      verifiedAt: now,
    })
    .where(eq(staffChannelLinks.id, match.id));

  return { workspaceId: match.workspaceId, userId: match.userId };
}

export async function unlinkStaffChannel(workspaceId: string, linkId: string): Promise<boolean> {
  const deleted = await getDatabase()
    .delete(staffChannelLinks)
    .where(and(eq(staffChannelLinks.workspaceId, workspaceId), eq(staffChannelLinks.id, linkId)))
    .returning({ id: staffChannelLinks.id });

  return deleted.length > 0;
}
