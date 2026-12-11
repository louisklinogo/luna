"use server";

import { revalidatePath } from "next/cache";
import {
  createClientMeasurement,
  createStaffPairingCode,
  createWorkspaceAppointment,
  createWorkspaceAvailabilityBlock,
  createWorkspaceContact,
  createWorkspaceExpense,
  createWorkspaceOrder,
  createWorkspaceTask,
  confirmWorkspaceAppointmentProposal,
  confirmWorkspaceExpenseProposal,
  confirmWorkspaceGarmentStageProposal,
  confirmWorkspaceMeasurementProposal,
  confirmWorkspaceOrderProposal,
  confirmWorkspacePaymentProposal,
  confirmWorkspaceTaskProposal,
  deleteWorkspaceAppointment,
  deleteWorkspaceAvailabilityBlock,
  deleteWorkspaceTask,
  importNotionMeasurementsBatch,
  recordOrderPayment,
  recordOutboundConversationMessage,
  resolveWorkspacePendingAction,
  unlinkStaffChannel,
  updateOrderGarmentStage,
  updateOrderStatus,
  updateWorkspaceAppointment,
  updateWorkspaceContactProfile,
  updateWorkspaceTask,
  verifyClientMeasurement,
  type AppointmentStatusValue,
  type AvailabilityBlockKindValue,
  type ClientMeasurementInput,
  type CreateExpenseInput,
  type CreateOrderInput,
  type GarmentProductionStageValue,
  type NotionMeasurementImportEntry,
  type OrderStatusValue,
  type PaymentMethodValue,
  type RecordPaymentInput,
  type TaskInput,
  type TaskPriorityValue,
  type TaskStatusValue,
} from "@luna/database";
import {
  appointmentCreateActionKind,
  expenseCreateActionKind,
  garmentStageUpdateActionKind,
  measurementCreateActionKind,
  orderCreateActionKind,
  paymentRecordActionKind,
  taskCreateActionKind,
  taskUpdateActionKind,
} from "@luna/domain";
import { z } from "zod";
import { requireCurrentWorkspace } from "@/lib/workspace-auth";

export type ActionResult<T = undefined> = T extends undefined
  ? { ok: true } | { ok: false; error: string }
  : { ok: true; data: T } | { ok: false; error: string };

const paymentMethodSchema = z.enum(["momo", "bank_transfer", "cash", "card"]);
const orderStatusSchema = z.enum(["draft", "confirmed", "in_production", "ready", "delivered", "cancelled"]);
const garmentStageSchema = z.enum(["cutting", "sewing", "fitting", "finishing", "ready", "delivered"]);
const appointmentStatusSchema = z.enum(["requested", "confirmed", "cancelled", "completed"]);
const availabilityKindSchema = z.enum(["unavailable", "fitting_window", "travel", "production_focus"]);
const taskStatusSchema = z.enum(["open", "in_progress", "done", "cancelled"]);
const taskPrioritySchema = z.enum(["low", "normal", "high", "urgent"]);
const pendingActionKindSchema = z.enum([
  appointmentCreateActionKind,
  measurementCreateActionKind,
  orderCreateActionKind,
  garmentStageUpdateActionKind,
  paymentRecordActionKind,
  expenseCreateActionKind,
  taskCreateActionKind,
  taskUpdateActionKind,
  "record_payment",
  "update_garment_stage",
  "schedule_appointment",
  "send_outreach",
]);

// ── Contacts & Measurements ──────────────────────────────────────────────────

const contactSchema = z.object({
  fullName: z.string().trim().min(1, "Enter client full name.").max(140),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email("Enter a valid email address.").optional().nullable().or(z.literal("")),
  labels: z.array(z.string().trim().min(1).max(40)).optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
  outreachConsent: z.boolean().optional(),
});

export async function createContactAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check client details." };
  }
  const { workspace } = await requireCurrentWorkspace();
  try {
    const contact = await createWorkspaceContact(workspace.workspaceId, {
      fullName: parsed.data.fullName,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      labels: parsed.data.labels,
      notes: parsed.data.notes || null,
      outreachConsent: parsed.data.outreachConsent ?? false,
    });
    revalidatePath("/contacts");
    revalidatePath("/orders");
    revalidatePath("/bookings");
    return { ok: true, data: { id: contact.id } };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not create client." };
  }
}

export async function updateContactAction(contactId: string, input: unknown): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(contactId);
  const parsed = contactSchema.partial().safeParse(input);
  if (!parsedId.success || !parsed.success) {
    return { ok: false, error: "Invalid client update payload." };
  }
  const { workspace } = await requireCurrentWorkspace();
  try {
    await updateWorkspaceContactProfile(workspace.workspaceId, parsedId.data, {
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      email: parsed.data.email || null,
      labels: parsed.data.labels,
      notes: parsed.data.notes,
      outreachConsent: parsed.data.outreachConsent,
    });
    revalidatePath("/contacts");
    revalidatePath("/inbox");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not update client." };
  }
}

const measurementFieldSchema = z.string().trim().max(40).optional().nullable();

const measurementSchema = z.object({
  contactId: z.string().uuid("Select a client."),
  dateTaken: z.string().optional().nullable(),
  captureMode: z.enum(["in_person", "virtual", "notion_import"]).optional(),
  neck: measurementFieldSchema,
  shoulder: measurementFieldSchema,
  chest: measurementFieldSchema,
  bicepRound: measurementFieldSchema,
  sleeveLength: measurementFieldSchema,
  stomach: measurementFieldSchema,
  topLength: measurementFieldSchema,
  cuff: measurementFieldSchema,
  waist: measurementFieldSchema,
  hip: measurementFieldSchema,
  lap: measurementFieldSchema,
  calf: measurementFieldSchema,
  trouserLength: measurementFieldSchema,
  ankleRound: measurementFieldSchema,
  notes: z.string().trim().max(2000).optional().nullable(),
});

export async function createMeasurementAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = measurementSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check measurement fields." };
  }
  const { user, workspace } = await requireCurrentWorkspace();
  try {
    const record = await createClientMeasurement(workspace.workspaceId, {
      ...(parsed.data as ClientMeasurementInput),
      measuredBy: user.name || user.email,
      verifiedBy: parsed.data.captureMode === "in_person" ? user.name || user.email : null,
    });
    revalidatePath("/contacts");
    revalidatePath("/orders");
    return { ok: true, data: { id: record.id } };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not save measurements." };
  }
}

export async function verifyMeasurementAction(measurementId: string): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(measurementId);
  if (!parsedId.success) return { ok: false, error: "Invalid measurement ID." };
  const { user, workspace } = await requireCurrentWorkspace();
  try {
    await verifyClientMeasurement(workspace.workspaceId, parsedId.data, user.name || user.email);
    revalidatePath("/contacts");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not verify measurement." };
  }
}

export async function importNotionMeasurementsAction(
  entries: NotionMeasurementImportEntry[],
): Promise<ActionResult<{ importedCount: number; createdContactsCount: number }>> {
  if (!Array.isArray(entries) || entries.length === 0) {
    return { ok: false, error: "Provide at least one Notion measurement row." };
  }
  const { user, workspace } = await requireCurrentWorkspace();
  try {
    const result = await importNotionMeasurementsBatch(
      workspace.workspaceId,
      entries,
      user.name || user.email,
    );
    revalidatePath("/contacts");
    return { ok: true, data: result };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Failed to import Notion measurements." };
  }
}

// ── Orders, Garment Production Stages & Payments ─────────────────────────────

const createOrderGarmentSchema = z.object({
  recipientContactId: z.string().uuid().optional().nullable(),
  recipientLabel: z.string().trim().max(120).optional().nullable(),
  measurementId: z.string().uuid().optional().nullable(),
  catalogItemId: z.string().uuid().optional().nullable(),
  garmentType: z.string().trim().min(1, "Enter garment description.").max(140),
  quantity: z.number().int().min(1).max(200).default(1),
  fabricNotes: z.string().trim().max(500).optional().nullable(),
  assignedTailor: z.string().trim().max(120).optional().nullable(),
  unitPriceMinor: z.number().int().min(0),
  unitCostMinor: z.number().int().min(0).optional(),
  productionStage: garmentStageSchema.optional(),
  targetDate: z.string().optional().nullable(),
});

const createOrderSchema = z.object({
  orderKind: z.enum(["individual", "group"]).default("individual"),
  groupTitle: z.string().trim().max(140).optional().nullable(),
  contactId: z.string().uuid("Select a primary client."),
  conversationId: z.string().uuid().optional().nullable(),
  eventDate: z.string().optional().nullable(),
  status: orderStatusSchema.optional(),
  currency: z.string().trim().length(3).default("GHS"),
  notes: z.string().trim().max(2000).optional().nullable(),
  garments: z.array(createOrderGarmentSchema).min(1, "Add at least one garment line item."),
  initialPayment: z.object({
    amountMinor: z.number().int().min(1),
    method: paymentMethodSchema,
    reference: z.string().trim().max(120).optional().nullable(),
    notes: z.string().trim().max(500).optional().nullable(),
  }).optional().nullable(),
});

export async function createOrderAction(input: unknown): Promise<ActionResult<{ id: string; orderNumber: string }>> {
  const parsed = createOrderSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check order details." };
  }
  const { user, workspace } = await requireCurrentWorkspace();
  try {
    const order = await createWorkspaceOrder(workspace.workspaceId, {
      ...(parsed.data as CreateOrderInput),
      createdBy: user.id,
    });
    revalidatePath("/orders");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return { ok: true, data: { id: order.orderId, orderNumber: order.orderNumber } };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not create order." };
  }
}

export async function updateOrderStatusAction(orderId: string, status: OrderStatusValue): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(orderId);
  const parsedStatus = orderStatusSchema.safeParse(status);
  if (!parsedId.success || !parsedStatus.success) {
    return { ok: false, error: "Invalid order status update." };
  }
  const { workspace } = await requireCurrentWorkspace();
  try {
    await updateOrderStatus(workspace.workspaceId, parsedId.data, parsedStatus.data);
    revalidatePath("/orders");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not update order status." };
  }
}

export async function updateGarmentStageAction(
  garmentId: string,
  stage: GarmentProductionStageValue,
  assignedTailor?: string | null,
): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(garmentId);
  const parsedStage = garmentStageSchema.safeParse(stage);
  if (!parsedId.success || !parsedStage.success) {
    return { ok: false, error: "Invalid garment stage update." };
  }
  const { workspace } = await requireCurrentWorkspace();
  try {
    await updateOrderGarmentStage(workspace.workspaceId, parsedId.data, parsedStage.data, assignedTailor);
    revalidatePath("/orders");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not update garment stage." };
  }
}

const recordPaymentSchema = z.object({
  orderId: z.string().uuid("Select an order."),
  amountMinor: z.number().int().min(1, "Enter payment amount."),
  currency: z.string().trim().length(3).default("GHS"),
  method: paymentMethodSchema,
  reference: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  receivedAt: z.iso.date().optional(),
});

export async function recordPaymentAction(input: unknown): Promise<ActionResult> {
  const parsed = recordPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check payment details." };
  }
  const { user, workspace } = await requireCurrentWorkspace();
  try {
    await recordOrderPayment(workspace.workspaceId, {
      ...(parsed.data as RecordPaymentInput),
      recordedBy: user.name || user.email,
    });
    revalidatePath("/orders");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    revalidatePath("/transactions");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not record payment." };
  }
}

const createExpenseSchema = z.object({
  orderId: z.string().uuid().optional().nullable(),
  kind: z.enum(["business_expense", "owner_withdrawal"]).default("business_expense"),
  category: z.string().trim().min(1, "Enter category.").max(80),
  description: z.string().trim().min(1, "Enter description.").max(300),
  recipientName: z.string().trim().max(120).optional().nullable(),
  amountMinor: z.number().int().min(1, "Enter amount."),
  currency: z.string().trim().length(3).default("GHS"),
  method: paymentMethodSchema.default("momo"),
  reference: z.string().trim().max(120).optional().nullable(),
  incurredAt: z.iso.date().optional().nullable(),
});

export async function createExpenseAction(input: unknown): Promise<ActionResult> {
  const parsed = createExpenseSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check expense details." };
  }
  const { user, workspace } = await requireCurrentWorkspace();
  if (workspace.role !== "owner" && workspace.role !== "admin") {
    return { ok: false, error: "Only workspace owners and admins can record outgoing transactions." };
  }
  try {
    await createWorkspaceExpense(workspace.workspaceId, {
      ...(parsed.data as CreateExpenseInput),
      recordedBy: user.name || user.email,
    });
    revalidatePath("/reports");
    revalidatePath("/transactions");
    revalidatePath("/orders");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not record expense." };
  }
}

// ── Appointments & Availability ──────────────────────────────────────────────

const appointmentSchema = z.object({
  contactId: z.string().uuid("Select a client."),
  catalogItemId: z.string().uuid().optional().nullable(),
  serviceName: z.string().trim().min(1, "Enter appointment title or service.").max(140),
  startsAt: z.string().min(1, "Choose start date & time."),
  endsAt: z.string().optional().nullable(),
  status: appointmentStatusSchema.optional(),
  notes: z.string().trim().max(1000).optional().nullable(),
  partySize: z.number().int().min(1).max(50).optional(),
});

export async function createAppointmentAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = appointmentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check appointment details." };
  }
  const { workspace } = await requireCurrentWorkspace();
  try {
    const appt = await createWorkspaceAppointment(workspace.workspaceId, parsed.data);
    revalidatePath("/bookings");
    revalidatePath("/dashboard");
    return { ok: true, data: { id: appt.id } };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not create appointment." };
  }
}

export async function updateAppointmentAction(
  appointmentId: string,
  patch: {
    status?: AppointmentStatusValue;
    startsAt?: string;
    endsAt?: string | null;
    serviceName?: string;
    notes?: string | null;
  },
): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(appointmentId);
  if (!parsedId.success) return { ok: false, error: "Invalid appointment ID." };
  const { workspace } = await requireCurrentWorkspace();
  try {
    await updateWorkspaceAppointment(workspace.workspaceId, parsedId.data, patch);
    revalidatePath("/bookings");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not update appointment." };
  }
}

export async function deleteAppointmentAction(appointmentId: string): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(appointmentId);
  if (!parsedId.success) return { ok: false, error: "Invalid appointment ID." };
  const { workspace } = await requireCurrentWorkspace();
  try {
    await deleteWorkspaceAppointment(workspace.workspaceId, parsedId.data);
    revalidatePath("/bookings");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not delete appointment." };
  }
}

const availabilityBlockSchema = z.object({
  title: z.string().trim().min(1, "Enter block title.").max(120),
  kind: availabilityKindSchema.default("unavailable"),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  notes: z.string().trim().max(500).optional().nullable(),
});

export async function createAvailabilityBlockAction(input: unknown): Promise<ActionResult> {
  const parsed = availabilityBlockSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check availability block details." };
  }
  const { workspace } = await requireCurrentWorkspace();
  try {
    await createWorkspaceAvailabilityBlock(workspace.workspaceId, {
      title: parsed.data.title,
      kind: parsed.data.kind as AvailabilityBlockKindValue,
      startsAt: parsed.data.startsAt,
      endsAt: parsed.data.endsAt,
      notes: parsed.data.notes || null,
    });
    revalidatePath("/bookings");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not add availability block." };
  }
}

export async function deleteAvailabilityBlockAction(blockId: string): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(blockId);
  if (!parsedId.success) return { ok: false, error: "Invalid block ID." };
  const { workspace } = await requireCurrentWorkspace();
  try {
    await deleteWorkspaceAvailabilityBlock(workspace.workspaceId, parsedId.data);
    revalidatePath("/bookings");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not delete availability block." };
  }
}

// ── Inbox Outbound Reply & Pending AI Action Governance ──────────────────────

const replySchema = z.object({
  conversationId: z.string().uuid(),
  body: z.string().trim().min(1, "Enter a message.").max(4000),
});

export async function sendWhatsAppReplyAction(input: unknown): Promise<ActionResult<{ messageId: string; sentAt: string }>> {
  const parsed = replySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check message text." };
  }
  const { workspace } = await requireCurrentWorkspace();
  try {
    const result = await recordOutboundConversationMessage(workspace.workspaceId, {
      conversationId: parsed.data.conversationId,
      body: parsed.data.body,
    });
    revalidatePath("/inbox");
    revalidatePath("/dashboard");
    return {
      ok: true,
      data: {
        messageId: result.message.id,
        sentAt: result.message.sentAt,
      },
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not send message." };
  }
}

export async function resolvePendingActionAction(
  actionId: string,
  decision: "confirm" | "reject",
  actionKind: string,
): Promise<ActionResult & { measurementId?: string }> {
  const parsedId = z.string().uuid().safeParse(actionId);
  const parsedDecision = z.enum(["confirm", "reject"]).safeParse(decision);
  const parsedActionKind = pendingActionKindSchema.safeParse(actionKind);
  if (!parsedId.success || !parsedDecision.success || !parsedActionKind.success) {
    return { ok: false, error: "Invalid governance decision." };
  }

  const { user, workspace } = await requireCurrentWorkspace();
  try {
    const mappedDecision = parsedDecision.data === "confirm" ? "confirmed" : "rejected";
    if (mappedDecision === "confirmed") {
      switch (parsedActionKind.data) {
        case appointmentCreateActionKind: {
          const result = await confirmWorkspaceAppointmentProposal(workspace.workspaceId, parsedId.data, user.id);
          if (result.status === "confirmed" || result.status === "already_confirmed") {
            revalidatePath("/inbox");
            revalidatePath("/bookings");
            revalidatePath("/dashboard");
            return { ok: true };
          }
          if (result.status === "unsupported" || result.status === "not_found") return { ok: false, error: "Appointment proposal was not found." };
          return { ok: false, error: "Appointment proposal is expired or already resolved." };
        }
        case measurementCreateActionKind: {
          const result = await confirmWorkspaceMeasurementProposal(
            workspace.workspaceId,
            parsedId.data,
            user.id,
            user.name || user.email,
          );
          if (result.status === "confirmed" || result.status === "already_confirmed") {
            revalidatePath("/contacts");
            revalidatePath("/orders");
            revalidatePath("/dashboard");
            return { ok: true, measurementId: result.measurementId };
          }
          if (result.status === "contact_not_found") return { ok: false, error: "The contact is no longer available in this workspace." };
          if (result.status === "unsupported" || result.status === "not_found") return { ok: false, error: "Measurement proposal was not found." };
          return { ok: false, error: "Measurement proposal is expired or already resolved." };
        }
        case orderCreateActionKind: {
          const result = await confirmWorkspaceOrderProposal(workspace.workspaceId, parsedId.data, user.id);
          if (result.status === "confirmed" || result.status === "already_confirmed") {
            revalidatePath("/orders");
            revalidatePath("/dashboard");
            return { ok: true };
          }
          if (result.status === "unsupported" || result.status === "not_found") return { ok: false, error: "Order proposal was not found." };
          return { ok: false, error: "Order proposal is expired or already resolved." };
        }
        case garmentStageUpdateActionKind: {
          const result = await confirmWorkspaceGarmentStageProposal(workspace.workspaceId, parsedId.data, user.id);
          if (result.status === "confirmed" || result.status === "already_confirmed") {
            revalidatePath("/orders");
            revalidatePath("/dashboard");
            return { ok: true };
          }
          if (result.status === "unsupported" || result.status === "not_found") return { ok: false, error: "Garment-stage proposal was not found." };
          return { ok: false, error: "Garment-stage proposal is expired, resolved, or its garment is unavailable." };
        }
        case paymentRecordActionKind: {
          const result = await confirmWorkspacePaymentProposal(workspace.workspaceId, parsedId.data, user.id);
          if (result.status === "confirmed" || result.status === "already_confirmed") {
            revalidatePath("/orders");
            revalidatePath("/reports");
            revalidatePath("/transactions");
            revalidatePath("/dashboard");
            return { ok: true };
          }
          if (result.status === "unsupported" || result.status === "not_found") return { ok: false, error: "Payment proposal was not found." };
          return { ok: false, error: "Payment proposal is expired, resolved, or its order is unavailable." };
        }
        case expenseCreateActionKind: {
          const result = await confirmWorkspaceExpenseProposal(workspace.workspaceId, parsedId.data, user.id);
          if (result.status === "confirmed" || result.status === "already_confirmed") {
            revalidatePath("/orders");
            revalidatePath("/reports");
            revalidatePath("/transactions");
            revalidatePath("/dashboard");
            return { ok: true };
          }
          if (result.status === "unsupported" || result.status === "not_found") return { ok: false, error: "Outgoing-entry proposal was not found." };
          return { ok: false, error: "Outgoing-entry proposal is expired, resolved, or its order is unavailable." };
        }
        case taskCreateActionKind:
        case taskUpdateActionKind: {
          const result = await confirmWorkspaceTaskProposal(workspace.workspaceId, parsedId.data, user.id);
          if (result.status === "confirmed" || result.status === "already_confirmed") {
            revalidatePath("/tasks");
            revalidatePath("/dashboard");
            return { ok: true };
          }
          if (result.status === "unsupported" || result.status === "not_found") return { ok: false, error: "Task proposal was not found." };
          return { ok: false, error: "Task proposal is expired, resolved, or its task is unavailable." };
        }
        case "record_payment":
        case "update_garment_stage":
        case "schedule_appointment":
        case "send_outreach":
          break;
      }
    }

    const resolved = await resolveWorkspacePendingAction(
      workspace.workspaceId,
      parsedId.data,
      mappedDecision,
      user.id,
      null,
      parsedActionKind.data,
    );

    if (!resolved) {
      return { ok: false, error: "Pending action was already resolved or expired." };
    }

    if (parsedDecision.data === "confirm") {
      const payload = resolved.payload ?? {};
      switch (resolved.actionKind) {
        case "record_payment": {
          const orderId = typeof payload.orderId === "string" ? payload.orderId : "";
          const amountMinor = Number(payload.amountMinor ?? 0);
          const method = paymentMethodSchema.safeParse(payload.method).success
            ? (payload.method as PaymentMethodValue)
            : "momo";
          if (orderId && amountMinor > 0) {
            await recordOrderPayment(workspace.workspaceId, {
              orderId,
              amountMinor,
              method,
              reference: typeof payload.reference === "string" ? payload.reference : null,
              notes: typeof payload.notes === "string" ? payload.notes : "Confirmed via AI Assistant approval",
              recordedBy: user.name || user.email,
            });
          }
          break;
        }
        case "update_garment_stage": {
          const garmentId = typeof payload.garmentId === "string" ? payload.garmentId : "";
          const stage = garmentStageSchema.safeParse(payload.stage).success
            ? (payload.stage as GarmentProductionStageValue)
            : "ready";
          if (garmentId) {
            await updateOrderGarmentStage(
              workspace.workspaceId,
              garmentId,
              stage,
              typeof payload.assignedTailor === "string" ? payload.assignedTailor : undefined,
            );
          }
          break;
        }
        case "schedule_appointment": {
          const contactId = typeof payload.contactId === "string" ? payload.contactId : "";
          const serviceName = typeof payload.serviceName === "string" ? payload.serviceName : "Bespoke Fitting";
          const startsAt = typeof payload.startsAt === "string" ? payload.startsAt : new Date().toISOString();
          if (contactId) {
            await createWorkspaceAppointment(workspace.workspaceId, {
              contactId,
              serviceName,
              startsAt,
              endsAt: typeof payload.endsAt === "string" ? payload.endsAt : null,
              notes: typeof payload.notes === "string" ? payload.notes : null,
            });
          }
          break;
        }
        case "send_outreach": {
          const contactId = typeof payload.contactId === "string" ? payload.contactId : null;
          const conversationId = typeof payload.conversationId === "string" ? payload.conversationId : null;
          const body = typeof payload.body === "string" ? payload.body : "";
          if ((contactId || conversationId) && body.trim()) {
            await recordOutboundConversationMessage(workspace.workspaceId, {
              contactId,
              conversationId,
              body,
              isOutreach: true,
            });
          }
          break;
        }
        default:
          break;
      }
    }

    revalidatePath("/inbox");
    revalidatePath("/orders");
    revalidatePath("/bookings");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not process governance decision." };
  }
}

// ── Staff WhatsApp Pairing & Tasks ───────────────────────────────────────────

export async function createStaffPairingCodeAction(
  provider: "telegram" = "telegram",
): Promise<ActionResult<{ pairingCode: string; expiresAt: string }>> {
  const { user, workspace } = await requireCurrentWorkspace();
  try {
    const result = await createStaffPairingCode(workspace.workspaceId, user.id, provider);
    revalidatePath("/settings");
    return { ok: true, data: result };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not create pairing code." };
  }
}

export async function unlinkStaffChannelAction(linkId: string): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(linkId);
  if (!parsedId.success) return { ok: false, error: "Invalid staff link ID." };
  const { workspace } = await requireCurrentWorkspace();
  try {
    await unlinkStaffChannel(workspace.workspaceId, parsedId.data);
    revalidatePath("/settings");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not unlink staff phone." };
  }
}

export async function createTaskAction(input: {
  title: string;
  description?: string | null;
  priority?: TaskPriorityValue;
  dueAt?: string | null;
  orderId?: string | null;
  contactId?: string | null;
}): Promise<ActionResult> {
  if (!input.title?.trim()) return { ok: false, error: "Enter a task title." };
  const { user, workspace } = await requireCurrentWorkspace();
  try {
    await createWorkspaceTask(workspace.workspaceId, {
      ...(input as TaskInput),
      createdBy: user.id,
    });
    revalidatePath("/dashboard");
    revalidatePath("/orders");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not create task." };
  }
}

export async function updateTaskAction(
  taskId: string,
  patch: { status?: TaskStatusValue; priority?: TaskPriorityValue; title?: string },
): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(taskId);
  if (!parsedId.success) return { ok: false, error: "Invalid task ID." };
  const { workspace } = await requireCurrentWorkspace();
  try {
    await updateWorkspaceTask(workspace.workspaceId, parsedId.data, patch);
    revalidatePath("/dashboard");
    revalidatePath("/orders");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not update task." };
  }
}

export async function deleteTaskAction(taskId: string): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(taskId);
  if (!parsedId.success) return { ok: false, error: "Invalid task ID." };
  const { workspace } = await requireCurrentWorkspace();
  try {
    await deleteWorkspaceTask(workspace.workspaceId, parsedId.data);
    revalidatePath("/dashboard");
    revalidatePath("/orders");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not delete task." };
  }
}
