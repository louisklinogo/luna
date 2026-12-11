import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import {
  expenseCreateActionKind,
  expenseProposalSchema,
  garmentStageProposalSchema,
  garmentStageUpdateActionKind,
  orderCreateActionKind,
  orderProposalSchema,
  paymentProposalSchema,
  paymentRecordActionKind,
} from "@luna/domain";
import { getDatabase } from "./client.js";
import {
  catalogItems,
  clientMeasurements,
  contacts,
  expenseEntries,
  orderGarments,
  orders,
  payments,
  pendingActions,
  workspaceMembers,
  workspaces,
} from "./schema.js";

export type OrderKindValue = "individual" | "group";
export type OrderStatusValue = "draft" | "confirmed" | "in_production" | "ready" | "delivered" | "cancelled";
export type GarmentProductionStageValue = "cutting" | "sewing" | "fitting" | "finishing" | "ready" | "delivered";
export type PaymentMethodValue = "momo" | "bank_transfer" | "cash" | "card";
export type ExpenseKindValue = "business_expense" | "owner_withdrawal";

type DatabaseTransaction = Parameters<Parameters<ReturnType<typeof getDatabase>["transaction"]>[0]>[0];

export type ConfirmOrderProposalResult =
  | { status: "confirmed" | "already_confirmed"; orderId: string; orderNumber: string }
  | { status: "expired" | "already_resolved" | "not_found" | "unsupported" };

export type ConfirmGarmentStageProposalResult =
  | { status: "confirmed"; orderId: string; orderStatus: OrderStatusValue }
  | { status: "already_confirmed"; garmentId: string }
  | { status: "expired" | "already_resolved" | "not_found" | "unsupported" | "garment_not_found" };

export type ConfirmPaymentProposalResult =
  | { status: "confirmed" | "already_confirmed"; paymentId: string }
  | { status: "expired" | "already_resolved" | "not_found" | "unsupported" | "order_not_found" };

export type ConfirmExpenseProposalResult =
  | { status: "confirmed" | "already_confirmed"; expenseId: string }
  | { status: "expired" | "already_resolved" | "not_found" | "unsupported" | "order_not_found" };

export interface OrderGarmentRecord {
  id: string;
  orderId: string;
  recipientContactId: string | null;
  recipientName: string | null;
  recipientLabel: string | null;
  measurementId: string | null;
  catalogItemId: string | null;
  garmentType: string;
  quantity: number;
  fabricNotes: string | null;
  assignedTailor: string | null;
  unitPriceMinor: number;
  unitCostMinor: number;
  productionStage: GarmentProductionStageValue;
  targetDate: string | null;
  deliveredAt: string | null;
}

export interface OrderPaymentRecord {
  id: string;
  orderId: string;
  contactId: string | null;
  amountMinor: number;
  currency: string;
  method: PaymentMethodValue;
  reference: string | null;
  receiptFileKey: string | null;
  notes: string | null;
  receivedAt: string;
  recordedBy: string | null;
}

export interface OrderRecord {
  id: string;
  workspaceId: string;
  orderNumber: string;
  orderKind: OrderKindValue;
  groupTitle: string | null;
  contactId: string;
  contactName: string;
  contactPhone: string | null;
  conversationId: string | null;
  eventDate: string | null;
  status: OrderStatusValue;
  totalMinor: number;
  effectiveTotalMinor: number;
  paidMinor: number;
  balanceMinor: number;
  directCogsMinor: number;
  grossMarginMinor: number;
  garmentUnitsCount: number;
  readyUnitsCount: number;
  deliveredUnitsCount: number;
  recipientCount: number;
  currency: string;
  notes: string | null;
  garments: OrderGarmentRecord[];
  payments: OrderPaymentRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderGarmentInput {
  recipientContactId?: string | null;
  recipientLabel?: string | null;
  measurementId?: string | null;
  catalogItemId?: string | null;
  garmentType: string;
  quantity?: number;
  fabricNotes?: string | null;
  assignedTailor?: string | null;
  unitPriceMinor: number;
  unitCostMinor?: number;
  productionStage?: GarmentProductionStageValue;
  targetDate?: Date | string | null;
}

export interface CreateOrderInput {
  orderKind?: OrderKindValue;
  groupTitle?: string | null;
  contactId: string;
  conversationId?: string | null;
  eventDate?: Date | string | null;
  status?: OrderStatusValue;
  totalMinor?: number;
  currency?: string;
  notes?: string | null;
  createdBy?: string | null;
  garments: CreateOrderGarmentInput[];
  initialPayment?: {
    amountMinor: number;
    method: PaymentMethodValue;
    reference?: string | null;
    notes?: string | null;
    receivedAt?: Date | string | null;
  } | null;
}

export interface RecordPaymentInput {
  orderId: string;
  contactId?: string | null;
  amountMinor: number;
  currency?: string;
  method: PaymentMethodValue;
  reference?: string | null;
  receiptFileKey?: string | null;
  notes?: string | null;
  receivedAt?: Date | string | null;
  recordedBy?: string | null;
}

export interface ExpenseEntryRecord {
  id: string;
  workspaceId: string;
  orderId: string | null;
  orderNumber: string | null;
  kind: ExpenseKindValue;
  category: string;
  description: string;
  recipientName: string | null;
  amountMinor: number;
  currency: string;
  method: PaymentMethodValue;
  reference: string | null;
  receiptFileKey: string | null;
  incurredAt: string;
  recordedBy: string | null;
  createdAt: string;
}

export interface CreateExpenseInput {
  orderId?: string | null;
  kind?: ExpenseKindValue;
  category: string;
  description: string;
  recipientName?: string | null;
  amountMinor: number;
  currency?: string;
  method?: PaymentMethodValue;
  reference?: string | null;
  receiptFileKey?: string | null;
  incurredAt?: Date | string | null;
  recordedBy?: string | null;
}

export interface WorkspaceFinancialSummary {
  currency: string;
  bookedRevenueMinor: number;
  bookedOrdersCount: number;
  cashCollectedMinor: number;
  accountsReceivableMinor: number;
  directCogsMinor: number;
  operatingExpensesMinor: number;
  accrualNetProfitMinor: number;
  cashOperatingProfitMinor: number;
  ownerWithdrawalsMinor: number;
  netCashFlowMinor: number;
  activeOrdersCount: number;
  activeGarmentUnitsCount: number;
  deliveredOrdersCount: number;
  deliveredGarmentUnits: Array<{ garmentType: string; units: number }>;
  paymentMethodBreakdown: Array<{ method: PaymentMethodValue; amountMinor: number; count: number }>;
  monthlySeries: Array<{
    month: string;
    cashCollectedMinor: number;
    expensesMinor: number;
    withdrawalsMinor: number;
  }>;
}

function parseOptionalDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function listWorkspaceOrders(workspaceId: string, limit = 250): Promise<OrderRecord[]> {
  const db = getDatabase();
  const orderRows = await db
    .select({
      id: orders.id,
      workspaceId: orders.workspaceId,
      orderNumber: orders.orderNumber,
      orderKind: orders.orderKind,
      groupTitle: orders.groupTitle,
      contactId: orders.contactId,
      contactFullName: contacts.fullName,
      contactDisplayName: contacts.displayName,
      contactPhone: contacts.phone,
      conversationId: orders.conversationId,
      eventDate: orders.eventDate,
      status: orders.status,
      totalMinor: orders.totalMinor,
      currency: orders.currency,
      notes: orders.notes,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
    })
    .from(orders)
    .innerJoin(contacts, and(eq(contacts.workspaceId, orders.workspaceId), eq(contacts.id, orders.contactId)))
    .where(eq(orders.workspaceId, workspaceId))
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(limit);

  if (orderRows.length === 0) return [];

  const orderIds = orderRows.map((o) => o.id);
  const [garmentRows, paymentRows, linkedExpenseRows] = await Promise.all([
    db
      .select({
        id: orderGarments.id,
        orderId: orderGarments.orderId,
        recipientContactId: orderGarments.recipientContactId,
        recipientFullName: contacts.fullName,
        recipientDisplayName: contacts.displayName,
        recipientLabel: orderGarments.recipientLabel,
        measurementId: orderGarments.measurementId,
        catalogItemId: orderGarments.catalogItemId,
        garmentType: orderGarments.garmentType,
        quantity: orderGarments.quantity,
        fabricNotes: orderGarments.fabricNotes,
        assignedTailor: orderGarments.assignedTailor,
        unitPriceMinor: orderGarments.unitPriceMinor,
        unitCostMinor: orderGarments.unitCostMinor,
        productionStage: orderGarments.productionStage,
        targetDate: orderGarments.targetDate,
        deliveredAt: orderGarments.deliveredAt,
      })
      .from(orderGarments)
      .leftJoin(
        contacts,
        and(eq(contacts.workspaceId, orderGarments.workspaceId), eq(contacts.id, orderGarments.recipientContactId)),
      )
      .where(and(eq(orderGarments.workspaceId, workspaceId), inArray(orderGarments.orderId, orderIds)))
      .orderBy(asc(orderGarments.createdAt), asc(orderGarments.id)),
    db
      .select()
      .from(payments)
      .where(and(eq(payments.workspaceId, workspaceId), inArray(payments.orderId, orderIds)))
      .orderBy(desc(payments.receivedAt), desc(payments.createdAt)),
    db
      .select({
        orderId: expenseEntries.orderId,
        amountMinor: expenseEntries.amountMinor,
      })
      .from(expenseEntries)
      .where(
        and(
          eq(expenseEntries.workspaceId, workspaceId),
          eq(expenseEntries.kind, "business_expense"),
          inArray(expenseEntries.orderId, orderIds),
        ),
      ),
  ]);

  const garmentsByOrder = new Map<string, OrderGarmentRecord[]>();
  for (const row of garmentRows) {
    const list = garmentsByOrder.get(row.orderId) ?? [];
    list.push({
      id: row.id,
      orderId: row.orderId,
      recipientContactId: row.recipientContactId,
      recipientName: row.recipientFullName || row.recipientDisplayName || row.recipientLabel || null,
      recipientLabel: row.recipientLabel,
      measurementId: row.measurementId,
      catalogItemId: row.catalogItemId,
      garmentType: row.garmentType,
      quantity: row.quantity,
      fabricNotes: row.fabricNotes,
      assignedTailor: row.assignedTailor,
      unitPriceMinor: row.unitPriceMinor,
      unitCostMinor: row.unitCostMinor,
      productionStage: row.productionStage,
      targetDate: row.targetDate ? row.targetDate.toISOString() : null,
      deliveredAt: row.deliveredAt ? row.deliveredAt.toISOString() : null,
    });
    garmentsByOrder.set(row.orderId, list);
  }

  const paymentsByOrder = new Map<string, OrderPaymentRecord[]>();
  for (const row of paymentRows) {
    const list = paymentsByOrder.get(row.orderId) ?? [];
    list.push({
      id: row.id,
      orderId: row.orderId,
      contactId: row.contactId,
      amountMinor: row.amountMinor,
      currency: row.currency,
      method: row.method,
      reference: row.reference,
      receiptFileKey: row.receiptFileKey,
      notes: row.notes,
      receivedAt: row.receivedAt.toISOString(),
      recordedBy: row.recordedBy,
    });
    paymentsByOrder.set(row.orderId, list);
  }

  const linkedExpenseByOrder = new Map<string, number>();
  for (const row of linkedExpenseRows) {
    if (!row.orderId) continue;
    linkedExpenseByOrder.set(row.orderId, (linkedExpenseByOrder.get(row.orderId) ?? 0) + row.amountMinor);
  }

  return orderRows.map((row) => {
    const orderGarmentsList = garmentsByOrder.get(row.id) ?? [];
    const orderPaymentsList = paymentsByOrder.get(row.id) ?? [];
    const garmentsSubtotalMinor = orderGarmentsList.reduce(
      (sum, g) => sum + Math.max(0, g.unitPriceMinor) * Math.max(1, g.quantity),
      0,
    );
    const effectiveTotalMinor = row.totalMinor > 0 ? row.totalMinor : garmentsSubtotalMinor;
    const paidMinor = orderPaymentsList.reduce((sum, p) => sum + Math.max(0, p.amountMinor), 0);
    const balanceMinor = Math.max(0, effectiveTotalMinor - paidMinor);
    const baseCostMinor = orderGarmentsList.reduce(
      (sum, g) => sum + Math.max(0, g.unitCostMinor) * Math.max(1, g.quantity),
      0,
    );
    const directCogsMinor = baseCostMinor + (linkedExpenseByOrder.get(row.id) ?? 0);
    const grossMarginMinor = effectiveTotalMinor - directCogsMinor;

    let garmentUnitsCount = 0;
    let readyUnitsCount = 0;
    let deliveredUnitsCount = 0;
    const recipients = new Set<string>();
    for (const g of orderGarmentsList) {
      const qty = Math.max(1, g.quantity);
      garmentUnitsCount += qty;
      if (g.productionStage === "ready" || g.productionStage === "delivered") readyUnitsCount += qty;
      if (g.productionStage === "delivered") deliveredUnitsCount += qty;
      if (g.recipientContactId) recipients.add(`c:${g.recipientContactId}`);
      else if (g.recipientLabel) recipients.add(`l:${g.recipientLabel.toLocaleLowerCase()}`);
    }

    return {
      id: row.id,
      workspaceId: row.workspaceId,
      orderNumber: row.orderNumber,
      orderKind: row.orderKind,
      groupTitle: row.groupTitle,
      contactId: row.contactId,
      contactName: row.contactFullName || row.contactDisplayName,
      contactPhone: row.contactPhone,
      conversationId: row.conversationId,
      eventDate: row.eventDate ? row.eventDate.toISOString() : null,
      status: row.status,
      totalMinor: row.totalMinor,
      effectiveTotalMinor,
      paidMinor,
      balanceMinor,
      directCogsMinor,
      grossMarginMinor,
      garmentUnitsCount,
      readyUnitsCount,
      deliveredUnitsCount,
      recipientCount: Math.max(1, recipients.size),
      currency: row.currency,
      notes: row.notes,
      garments: orderGarmentsList,
      payments: orderPaymentsList,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });
}

async function createWorkspaceOrderInTransaction(
  tx: DatabaseTransaction,
  workspaceId: string,
  input: CreateOrderInput,
): Promise<{ orderId: string; orderNumber: string }> {
  const [workspace] = await tx
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .for("update")
    .limit(1);
  if (!workspace) throw new Error("Workspace not found");

  const year = new Date().getFullYear();
  const [countRow] = await tx
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(orders)
    .where(eq(orders.workspaceId, workspaceId));

  const nextSeq = (countRow?.count ?? 0) + 1;
  const orderNumber = `CMK-${year}-${String(nextSeq).padStart(4, "0")}`;
  const computedSubtotal = input.garments.reduce(
    (sum, g) => sum + Math.max(0, Math.trunc(g.unitPriceMinor)) * Math.max(1, Math.trunc(g.quantity ?? 1)),
    0,
  );
  const totalMinor = input.totalMinor && input.totalMinor > 0 ? Math.trunc(input.totalMinor) : computedSubtotal;
  const currency = (input.currency || "GHS").toUpperCase();
  const now = new Date();

  const [createdOrder] = await tx
    .insert(orders)
    .values({
      workspaceId,
      orderNumber,
      orderKind: input.orderKind ?? (input.garments.length > 1 ? "group" : "individual"),
      groupTitle: input.groupTitle?.trim() || null,
      contactId: input.contactId,
      conversationId: input.conversationId ?? null,
      eventDate: parseOptionalDate(input.eventDate),
      status: input.status ?? "confirmed",
      totalMinor,
      currency,
      notes: input.notes?.trim() || null,
      createdBy: input.createdBy ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: orders.id, orderNumber: orders.orderNumber });

  if (!createdOrder) throw new Error("Failed to create order");

  if (input.garments.length > 0) {
    await tx.insert(orderGarments).values(
      input.garments.map((g) => ({
        workspaceId,
        orderId: createdOrder.id,
        recipientContactId: g.recipientContactId ?? input.contactId,
        recipientLabel: g.recipientLabel?.trim() || null,
        measurementId: g.measurementId ?? null,
        catalogItemId: g.catalogItemId ?? null,
        garmentType: g.garmentType.trim(),
        quantity: Math.max(1, Math.trunc(g.quantity ?? 1)),
        fabricNotes: g.fabricNotes?.trim() || null,
        assignedTailor: g.assignedTailor?.trim() || null,
        unitPriceMinor: Math.max(0, Math.trunc(g.unitPriceMinor)),
        unitCostMinor: Math.max(0, Math.trunc(g.unitCostMinor ?? 0)),
        productionStage: g.productionStage ?? "cutting",
        targetDate: parseOptionalDate(g.targetDate) ?? parseOptionalDate(input.eventDate),
        createdAt: now,
        updatedAt: now,
      })),
    );
  }

  if (input.initialPayment && input.initialPayment.amountMinor > 0) {
    await tx.insert(payments).values({
      workspaceId,
      orderId: createdOrder.id,
      contactId: input.contactId,
      amountMinor: Math.trunc(input.initialPayment.amountMinor),
      currency,
      method: input.initialPayment.method,
      reference: input.initialPayment.reference?.trim() || null,
      notes: input.initialPayment.notes?.trim() || null,
      receivedAt: parseOptionalDate(input.initialPayment.receivedAt) ?? now,
      recordedBy: input.createdBy ?? null,
      createdAt: now,
    });
  }

  return { orderId: createdOrder.id, orderNumber: createdOrder.orderNumber };
}

export async function createWorkspaceOrder(workspaceId: string, input: CreateOrderInput): Promise<{ orderId: string; orderNumber: string }> {
  return getDatabase().transaction((tx) => createWorkspaceOrderInTransaction(tx, workspaceId, input));
}

export async function confirmWorkspaceOrderProposal(
  workspaceId: string,
  actionId: string,
  memberId: string,
): Promise<ConfirmOrderProposalResult> {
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
    if (action.actionKind !== orderCreateActionKind) return { status: "unsupported" };
    if (action.status === "confirmed" && action.resultRef) {
      const [existing] = await tx
        .select({ orderNumber: orders.orderNumber })
        .from(orders)
        .where(and(eq(orders.workspaceId, workspaceId), eq(orders.id, action.resultRef)))
        .limit(1);
      return existing
        ? { status: "already_confirmed", orderId: action.resultRef, orderNumber: existing.orderNumber }
        : { status: "already_resolved" };
    }
    if (action.status !== "pending") return { status: "already_resolved" };

    const now = new Date();
    if (action.expiresAt <= now) {
      await tx.update(pendingActions)
        .set({ status: "expired", resolvedAt: now })
        .where(and(eq(pendingActions.workspaceId, workspaceId), eq(pendingActions.id, actionId)));
      return { status: "expired" };
    }

    const proposal = orderProposalSchema.parse(action.payload);
    const contactIds = Array.from(new Set([
      proposal.contactId,
      ...proposal.garments.flatMap((garment) => garment.recipientContactId ? [garment.recipientContactId] : []),
    ]));
    const contactRows = await tx.select({ id: contacts.id })
      .from(contacts)
      .where(and(eq(contacts.workspaceId, workspaceId), inArray(contacts.id, contactIds)));
    if (contactRows.length !== contactIds.length) throw new Error("A contact is no longer available in this workspace");

    const measurementIds = Array.from(new Set(proposal.garments.flatMap((garment) => garment.measurementId ? [garment.measurementId] : [])));
    if (measurementIds.length > 0) {
      const measurementRows = await tx.select({ id: clientMeasurements.id, contactId: clientMeasurements.contactId })
        .from(clientMeasurements)
        .where(and(eq(clientMeasurements.workspaceId, workspaceId), inArray(clientMeasurements.id, measurementIds)));
      if (measurementRows.length !== measurementIds.length) throw new Error("A measurement is no longer available in this workspace");
      const measurementsById = new Map(measurementRows.map((row) => [row.id, row.contactId]));
      for (const garment of proposal.garments) {
        if (!garment.measurementId) continue;
        const expectedContactId = garment.recipientContactId ?? proposal.contactId;
        if (measurementsById.get(garment.measurementId) !== expectedContactId) {
          throw new Error("Each garment measurement must belong to its recipient");
        }
      }
    }

    const catalogItemIds = Array.from(new Set(proposal.garments.flatMap((garment) => garment.catalogItemId ? [garment.catalogItemId] : [])));
    if (catalogItemIds.length > 0) {
      const catalogRows = await tx.select({ id: catalogItems.id })
        .from(catalogItems)
        .where(and(eq(catalogItems.workspaceId, workspaceId), inArray(catalogItems.id, catalogItemIds)));
      if (catalogRows.length !== catalogItemIds.length) throw new Error("A catalogue item is no longer available in this workspace");
    }

    const created = await createWorkspaceOrderInTransaction(tx, workspaceId, {
      orderKind: proposal.orderKind,
      groupTitle: proposal.orderKind === "group" ? proposal.groupTitle : null,
      contactId: proposal.contactId,
      eventDate: proposal.eventDate,
      status: "confirmed",
      notes: proposal.notes,
      createdBy: memberId,
      garments: proposal.garments.map((garment) => ({
        ...garment,
        unitPriceMinor: Math.round(garment.unitPriceGhs * 100),
        unitCostMinor: 0,
      })),
    });

    const [resolved] = await tx.update(pendingActions)
      .set({ status: "confirmed", resolvedByUserId: memberId, resolvedAt: now, resultRef: created.orderId })
      .where(and(
        eq(pendingActions.workspaceId, workspaceId),
        eq(pendingActions.id, actionId),
        eq(pendingActions.status, "pending"),
      ))
      .returning({ id: pendingActions.id });
    if (!resolved) throw new Error("Failed to resolve order proposal");

    return { status: "confirmed", ...created };
  });
}

export async function updateOrderStatus(
  workspaceId: string,
  orderId: string,
  status: OrderStatusValue,
): Promise<boolean> {
  const updated = await getDatabase()
    .update(orders)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(orders.workspaceId, workspaceId), eq(orders.id, orderId)))
    .returning({ id: orders.id });

  return updated.length > 0;
}

export async function updateOrderGarmentStage(
  workspaceId: string,
  garmentId: string,
  productionStage: GarmentProductionStageValue,
  assignedTailor?: string | null,
): Promise<{ orderId: string; orderStatus: OrderStatusValue } | null> {
  return getDatabase().transaction(async (tx) => {
    const now = new Date();
    const updatePayload: Record<string, unknown> = {
      productionStage,
      updatedAt: now,
      deliveredAt: productionStage === "delivered" ? now : null,
    };
    if (assignedTailor !== undefined) {
      updatePayload.assignedTailor = assignedTailor?.trim() || null;
    }

    const [updatedGarment] = await tx
      .update(orderGarments)
      .set(updatePayload)
      .where(and(eq(orderGarments.workspaceId, workspaceId), eq(orderGarments.id, garmentId)))
      .returning({ id: orderGarments.id, orderId: orderGarments.orderId });

    if (!updatedGarment) return null;

    const siblings = await tx
      .select({ productionStage: orderGarments.productionStage })
      .from(orderGarments)
      .where(and(eq(orderGarments.workspaceId, workspaceId), eq(orderGarments.orderId, updatedGarment.orderId)));

    let derivedStatus: OrderStatusValue = "in_production";
    if (siblings.length > 0 && siblings.every((s) => s.productionStage === "delivered")) {
      derivedStatus = "delivered";
    } else if (
      siblings.length > 0 &&
      siblings.every((s) => s.productionStage === "ready" || s.productionStage === "delivered")
    ) {
      derivedStatus = "ready";
    }

    await tx
      .update(orders)
      .set({ status: derivedStatus, updatedAt: now })
      .where(
        and(
          eq(orders.workspaceId, workspaceId),
          eq(orders.id, updatedGarment.orderId),
          sql`${orders.status} <> 'cancelled'`,
        ),
      );

    return { orderId: updatedGarment.orderId, orderStatus: derivedStatus };
  });
}

export async function confirmWorkspaceGarmentStageProposal(
  workspaceId: string,
  actionId: string,
  memberId: string,
): Promise<ConfirmGarmentStageProposalResult> {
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
    if (action.actionKind !== garmentStageUpdateActionKind) return { status: "unsupported" };
    if (action.status === "confirmed" && action.resultRef) {
      return { status: "already_confirmed", garmentId: action.resultRef };
    }
    if (action.status !== "pending") return { status: "already_resolved" };

    const now = new Date();
    if (action.expiresAt <= now) {
      await tx.update(pendingActions)
        .set({ status: "expired", resolvedAt: now })
        .where(and(eq(pendingActions.workspaceId, workspaceId), eq(pendingActions.id, actionId)));
      return { status: "expired" };
    }

    const proposal = garmentStageProposalSchema.parse(action.payload);
    const [garment] = await tx.select({ id: orderGarments.id, orderId: orderGarments.orderId })
      .from(orderGarments)
      .where(and(eq(orderGarments.workspaceId, workspaceId), eq(orderGarments.id, proposal.garmentId)))
      .for("update")
      .limit(1);
    if (!garment) return { status: "garment_not_found" };

    const [order] = await tx.select({ id: orders.id, status: orders.status })
      .from(orders)
      .where(and(eq(orders.workspaceId, workspaceId), eq(orders.id, garment.orderId)))
      .for("update")
      .limit(1);
    if (!order) return { status: "garment_not_found" };

    const updateValues: Partial<typeof orderGarments.$inferInsert> = {
      productionStage: proposal.stage,
      deliveredAt: proposal.stage === "delivered" ? now : null,
      updatedAt: now,
    };
    if (proposal.assignedTailor !== undefined) {
      updateValues.assignedTailor = proposal.assignedTailor?.trim() || null;
    }
    await tx.update(orderGarments)
      .set(updateValues)
      .where(and(eq(orderGarments.workspaceId, workspaceId), eq(orderGarments.id, garment.id)));

    const siblings = await tx.select({ productionStage: orderGarments.productionStage })
      .from(orderGarments)
      .where(and(eq(orderGarments.workspaceId, workspaceId), eq(orderGarments.orderId, order.id)));
    let nextOrderStatus: OrderStatusValue = "in_production";
    if (siblings.length > 0 && siblings.every((sibling) => sibling.productionStage === "delivered")) {
      nextOrderStatus = "delivered";
    } else if (siblings.length > 0 && siblings.every((sibling) => sibling.productionStage === "ready" || sibling.productionStage === "delivered")) {
      nextOrderStatus = "ready";
    }
    if (order.status !== "cancelled") {
      await tx.update(orders)
        .set({ status: nextOrderStatus, updatedAt: now })
        .where(and(eq(orders.workspaceId, workspaceId), eq(orders.id, order.id)));
    }

    const [resolved] = await tx.update(pendingActions)
      .set({ status: "confirmed", resolvedByUserId: memberId, resolvedAt: now, resultRef: garment.id })
      .where(and(
        eq(pendingActions.workspaceId, workspaceId),
        eq(pendingActions.id, actionId),
        eq(pendingActions.status, "pending"),
      ))
      .returning({ id: pendingActions.id });
    if (!resolved) throw new Error("Failed to resolve garment-stage proposal");
    return { status: "confirmed", orderId: order.id, orderStatus: order.status === "cancelled" ? "cancelled" : nextOrderStatus };
  });
}

export async function confirmWorkspacePaymentProposal(
  workspaceId: string,
  actionId: string,
  memberId: string,
): Promise<ConfirmPaymentProposalResult> {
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
    if (action.actionKind !== paymentRecordActionKind) return { status: "unsupported" };
    if (action.status === "confirmed" && action.resultRef) return { status: "already_confirmed", paymentId: action.resultRef };
    if (action.status !== "pending") return { status: "already_resolved" };

    const now = new Date();
    if (action.expiresAt <= now) {
      await tx.update(pendingActions)
        .set({ status: "expired", resolvedAt: now })
        .where(and(eq(pendingActions.workspaceId, workspaceId), eq(pendingActions.id, actionId)));
      return { status: "expired" };
    }

    const proposal = paymentProposalSchema.parse(action.payload);
    const [order] = await tx.select({ id: orders.id, contactId: orders.contactId, currency: orders.currency })
      .from(orders)
      .where(and(eq(orders.workspaceId, workspaceId), eq(orders.id, proposal.orderId)))
      .for("update")
      .limit(1);
    if (!order) return { status: "order_not_found" };

    const [payment] = await tx.insert(payments).values({
      workspaceId,
      orderId: order.id,
      contactId: order.contactId,
      amountMinor: Math.round(proposal.amountGhs * 100),
      currency: order.currency,
      method: proposal.method,
      reference: proposal.reference ?? null,
      notes: proposal.notes ?? null,
      receivedAt: parseOptionalDate(proposal.receivedAt) ?? now,
      recordedBy: memberId,
      createdAt: now,
    }).returning({ id: payments.id });
    if (!payment) throw new Error("Failed to record proposed payment");

    const [resolved] = await tx.update(pendingActions)
      .set({ status: "confirmed", resolvedByUserId: memberId, resolvedAt: now, resultRef: payment.id })
      .where(and(
        eq(pendingActions.workspaceId, workspaceId),
        eq(pendingActions.id, actionId),
        eq(pendingActions.status, "pending"),
      ))
      .returning({ id: pendingActions.id });
    if (!resolved) throw new Error("Failed to resolve payment proposal");
    return { status: "confirmed", paymentId: payment.id };
  });
}

export async function confirmWorkspaceExpenseProposal(
  workspaceId: string,
  actionId: string,
  memberId: string,
): Promise<ConfirmExpenseProposalResult> {
  return getDatabase().transaction(async (tx) => {
    const [membership] = await tx.select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, memberId)))
      .for("update")
      .limit(1);
    if (!membership) throw new Error("Workspace membership is no longer active");
    if (membership.role !== "owner" && membership.role !== "admin") {
      throw new Error("Only workspace owners and admins can confirm outgoing financial entries");
    }

    const [action] = await tx.select()
      .from(pendingActions)
      .where(and(eq(pendingActions.workspaceId, workspaceId), eq(pendingActions.id, actionId)))
      .for("update")
      .limit(1);
    if (!action) return { status: "not_found" };
    if (action.actionKind !== expenseCreateActionKind) return { status: "unsupported" };
    if (action.status === "confirmed" && action.resultRef) return { status: "already_confirmed", expenseId: action.resultRef };
    if (action.status !== "pending") return { status: "already_resolved" };

    const now = new Date();
    if (action.expiresAt <= now) {
      await tx.update(pendingActions)
        .set({ status: "expired", resolvedAt: now })
        .where(and(eq(pendingActions.workspaceId, workspaceId), eq(pendingActions.id, actionId)));
      return { status: "expired" };
    }

    const proposal = expenseProposalSchema.parse(action.payload);
    if (proposal.orderId) {
      const [order] = await tx.select({ id: orders.id })
        .from(orders)
        .where(and(eq(orders.workspaceId, workspaceId), eq(orders.id, proposal.orderId)))
        .for("update")
        .limit(1);
      if (!order) return { status: "order_not_found" };
    }

    const [expense] = await tx.insert(expenseEntries).values({
      workspaceId,
      orderId: proposal.orderId ?? null,
      kind: proposal.kind,
      category: proposal.category,
      description: proposal.description,
      recipientName: proposal.recipientName ?? null,
      amountMinor: Math.round(proposal.amountGhs * 100),
      currency: "GHS",
      method: proposal.method,
      reference: proposal.reference ?? null,
      incurredAt: parseOptionalDate(proposal.incurredAt) ?? now,
      recordedBy: memberId,
      createdAt: now,
    }).returning({ id: expenseEntries.id });
    if (!expense) throw new Error("Failed to record proposed outgoing entry");

    const [resolved] = await tx.update(pendingActions)
      .set({ status: "confirmed", resolvedByUserId: memberId, resolvedAt: now, resultRef: expense.id })
      .where(and(
        eq(pendingActions.workspaceId, workspaceId),
        eq(pendingActions.id, actionId),
        eq(pendingActions.status, "pending"),
      ))
      .returning({ id: pendingActions.id });
    if (!resolved) throw new Error("Failed to resolve outgoing-entry proposal");
    return { status: "confirmed", expenseId: expense.id };
  });
}

export async function recordOrderPayment(workspaceId: string, input: RecordPaymentInput): Promise<OrderPaymentRecord> {
  const now = new Date();
  const receivedAt = parseOptionalDate(input.receivedAt) ?? now;
  const [inserted] = await getDatabase()
    .insert(payments)
    .values({
      workspaceId,
      orderId: input.orderId,
      contactId: input.contactId ?? null,
      amountMinor: Math.max(1, Math.trunc(input.amountMinor)),
      currency: (input.currency || "GHS").toUpperCase(),
      method: input.method,
      reference: input.reference?.trim() || null,
      receiptFileKey: input.receiptFileKey ?? null,
      notes: input.notes?.trim() || null,
      receivedAt,
      recordedBy: input.recordedBy ?? null,
      createdAt: now,
    })
    .returning();

  if (!inserted) {
    throw new Error("Failed to record order payment");
  }

  return {
    id: inserted.id,
    orderId: inserted.orderId,
    contactId: inserted.contactId,
    amountMinor: inserted.amountMinor,
    currency: inserted.currency,
    method: inserted.method,
    reference: inserted.reference,
    receiptFileKey: inserted.receiptFileKey,
    notes: inserted.notes,
    receivedAt: inserted.receivedAt.toISOString(),
    recordedBy: inserted.recordedBy,
  };
}

type FinancePeriod = { from: Date; to: Date };

export async function listWorkspacePaymentTransactions(workspaceId: string, period: FinancePeriod) {
  const rows = await getDatabase().select({
    id: payments.id, date: payments.receivedAt, amountMinor: payments.amountMinor,
    currency: payments.currency, method: payments.method, reference: payments.reference,
    hasEvidence: sql<boolean>`${payments.receiptFileKey} is not null`,
    reconciled: sql<boolean>`${payments.reconciledAt} is not null`,
    orderNumber: orders.orderNumber, contactName: contacts.displayName,
  }).from(payments)
    .innerJoin(orders, and(eq(orders.workspaceId, payments.workspaceId), eq(orders.id, payments.orderId)))
    .innerJoin(contacts, and(eq(contacts.workspaceId, orders.workspaceId), eq(contacts.id, orders.contactId)))
    .where(and(eq(payments.workspaceId, workspaceId), gte(payments.receivedAt, period.from), lte(payments.receivedAt, period.to)))
    .orderBy(desc(payments.receivedAt), desc(payments.id));
  return rows.map((row) => ({ ...row, date: row.date.toISOString() }));
}

export async function listWorkspaceExpenses(workspaceId: string, limit?: number, period?: FinancePeriod): Promise<ExpenseEntryRecord[]> {
  const filters = [eq(expenseEntries.workspaceId, workspaceId)];
  if (period) filters.push(gte(expenseEntries.incurredAt, period.from), lte(expenseEntries.incurredAt, period.to));
  const query = getDatabase()
    .select({
      id: expenseEntries.id,
      workspaceId: expenseEntries.workspaceId,
      orderId: expenseEntries.orderId,
      orderNumber: orders.orderNumber,
      kind: expenseEntries.kind,
      category: expenseEntries.category,
      description: expenseEntries.description,
      recipientName: expenseEntries.recipientName,
      amountMinor: expenseEntries.amountMinor,
      currency: expenseEntries.currency,
      method: expenseEntries.method,
      reference: expenseEntries.reference,
      receiptFileKey: expenseEntries.receiptFileKey,
      incurredAt: expenseEntries.incurredAt,
      recordedBy: expenseEntries.recordedBy,
      createdAt: expenseEntries.createdAt,
    })
    .from(expenseEntries)
    .leftJoin(orders, and(eq(orders.workspaceId, expenseEntries.workspaceId), eq(orders.id, expenseEntries.orderId)))
    .where(and(...filters))
    .orderBy(desc(expenseEntries.incurredAt), desc(expenseEntries.createdAt));
  const rows = await (limit === undefined && period ? query : query.limit(limit ?? 300));

  return rows.map((row) => ({
    ...row,
    orderNumber: row.orderNumber ?? null,
    incurredAt: row.incurredAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getPaymentEvidence(workspaceId: string, paymentId: string) {
  const [payment] = await getDatabase().select({ fileKey: payments.receiptFileKey })
    .from(payments).where(and(eq(payments.workspaceId, workspaceId), eq(payments.id, paymentId)));
  return payment ?? null;
}

export async function attachPaymentEvidence(workspaceId: string, paymentId: string, fileKey: string) {
  const [payment] = await getDatabase().update(payments).set({ receiptFileKey: fileKey })
    .where(and(eq(payments.workspaceId, workspaceId), eq(payments.id, paymentId), sql`${payments.receiptFileKey} is null`))
    .returning({ id: payments.id });
  return Boolean(payment);
}

export async function reconcileWorkspacePayment(workspaceId: string, paymentId: string, userId: string) {
  const [payment] = await getDatabase().update(payments).set({ reconciledAt: new Date(), reconciledBy: userId })
    .where(and(eq(payments.workspaceId, workspaceId), eq(payments.id, paymentId),
      sql`${payments.reconciledAt} is null`,
      sql`(${payments.receiptFileKey} is not null or nullif(btrim(${payments.reference}), '') is not null)`))
    .returning({ id: payments.id });
  return Boolean(payment);
}

export async function createWorkspaceExpense(workspaceId: string, input: CreateExpenseInput): Promise<ExpenseEntryRecord> {
  const now = new Date();
  const incurredAt = parseOptionalDate(input.incurredAt) ?? now;
  const [inserted] = await getDatabase()
    .insert(expenseEntries)
    .values({
      workspaceId,
      orderId: input.orderId ?? null,
      kind: input.kind ?? "business_expense",
      category: input.category.trim(),
      description: input.description.trim(),
      recipientName: input.recipientName?.trim() || null,
      amountMinor: Math.max(1, Math.trunc(input.amountMinor)),
      currency: (input.currency || "GHS").toUpperCase(),
      method: input.method ?? "momo",
      reference: input.reference?.trim() || null,
      receiptFileKey: input.receiptFileKey ?? null,
      incurredAt,
      recordedBy: input.recordedBy ?? null,
      createdAt: now,
    })
    .returning();

  if (!inserted) {
    throw new Error("Failed to record expense entry");
  }

  return {
    id: inserted.id,
    workspaceId: inserted.workspaceId,
    orderId: inserted.orderId,
    orderNumber: null,
    kind: inserted.kind,
    category: inserted.category,
    description: inserted.description,
    recipientName: inserted.recipientName,
    amountMinor: inserted.amountMinor,
    currency: inserted.currency,
    method: inserted.method,
    reference: inserted.reference,
    receiptFileKey: inserted.receiptFileKey,
    incurredAt: inserted.incurredAt.toISOString(),
    recordedBy: inserted.recordedBy,
    createdAt: inserted.createdAt.toISOString(),
  };
}

export async function getWorkspaceFinancialSummary(
  workspaceId: string,
  options?: { from?: Date; to?: Date },
  db: Pick<ReturnType<typeof getDatabase>, "select"> = getDatabase(),
): Promise<WorkspaceFinancialSummary> {
  const paymentConds = [eq(payments.workspaceId, workspaceId)];
  const expenseConds = [eq(expenseEntries.workspaceId, workspaceId)];
  const bookedOrderConds = [eq(orders.workspaceId, workspaceId), sql`${orders.status} not in ('draft', 'cancelled')`];
  const deliveryConds = [eq(orderGarments.workspaceId, workspaceId), sql`${orderGarments.deliveredAt} is not null`];

  if (options?.from) {
    paymentConds.push(gte(payments.receivedAt, options.from));
    expenseConds.push(gte(expenseEntries.incurredAt, options.from));
    bookedOrderConds.push(gte(orders.createdAt, options.from));
    deliveryConds.push(gte(orderGarments.deliveredAt, options.from));
  }
  if (options?.to) {
    paymentConds.push(lte(payments.receivedAt, options.to));
    expenseConds.push(lte(expenseEntries.incurredAt, options.to));
    bookedOrderConds.push(lte(orders.createdAt, options.to));
    deliveryConds.push(lte(orderGarments.deliveredAt, options.to));
  }

  const [periodPayments, periodExpenses, periodOrders, balances, periodDeliveries, completedOrders] = await Promise.all([
    db.select().from(payments).where(and(...paymentConds)),
    db.select().from(expenseEntries).where(and(...expenseConds)),
    db.select({ totalMinor: orders.totalMinor }).from(orders).where(and(...bookedOrderConds)),
    db.select({
      status: orders.status,
      total: sql<number>`case when ${orders.totalMinor} > 0 then ${orders.totalMinor} else (
        select coalesce(sum(${orderGarments.quantity} * ${orderGarments.unitPriceMinor}), 0)
        from ${orderGarments} where ${orderGarments.orderId} = ${orders.id} and ${orderGarments.workspaceId} = ${workspaceId}
      ) end`.mapWith(Number),
      paid: sql<number>`(select coalesce(sum(${payments.amountMinor}), 0)
        from ${payments} where ${payments.orderId} = ${orders.id} and ${payments.workspaceId} = ${workspaceId})`.mapWith(Number),
      garmentUnits: sql<number>`(select coalesce(sum(${orderGarments.quantity}), 0)
        from ${orderGarments} where ${orderGarments.orderId} = ${orders.id} and ${orderGarments.workspaceId} = ${workspaceId})`.mapWith(Number),
    }).from(orders).where(and(eq(orders.workspaceId, workspaceId), sql`${orders.status} not in ('draft', 'cancelled')`)),
    db.select({
      garmentType: orderGarments.garmentType,
      units: sql<number>`sum(${orderGarments.quantity})`.mapWith(Number),
    }).from(orderGarments).where(and(...deliveryConds)).groupBy(orderGarments.garmentType),
    db.select({ deliveredAt: sql<Date>`max(${orderGarments.deliveredAt})`.mapWith(orderGarments.deliveredAt) })
      .from(orderGarments)
      .innerJoin(orders, and(eq(orders.id, orderGarments.orderId), eq(orders.workspaceId, orderGarments.workspaceId)))
      .where(and(eq(orderGarments.workspaceId, workspaceId), eq(orders.status, "delivered")))
      .groupBy(orderGarments.orderId)
      .having(sql`count(*) = count(${orderGarments.deliveredAt})`),
  ]);

  const cashCollectedMinor = periodPayments.reduce((sum, p) => sum + p.amountMinor, 0);
  const bookedRevenueMinor = periodOrders.reduce((sum, o) => sum + o.totalMinor, 0);

  let directCogsMinor = 0;
  let operatingExpensesMinor = 0;
  let ownerWithdrawalsMinor = 0;

  for (const exp of periodExpenses) {
    if (exp.kind === "owner_withdrawal") {
      ownerWithdrawalsMinor += exp.amountMinor;
    } else if (exp.orderId) {
      directCogsMinor += exp.amountMinor;
    } else {
      operatingExpensesMinor += exp.amountMinor;
    }
  }

  const accountsReceivableMinor = balances.reduce((sum, order) => sum + Math.max(0, order.total - order.paid), 0);
  const activeOrders = balances.filter((order) => order.status !== "delivered");
  const activeOrdersCount = activeOrders.length;
  const activeGarmentUnitsCount = activeOrders.reduce((sum, order) => sum + order.garmentUnits, 0);

  const methodMap = new Map<PaymentMethodValue, { amountMinor: number; count: number }>();
  for (const p of periodPayments) {
    const entry = methodMap.get(p.method) ?? { amountMinor: 0, count: 0 };
    entry.amountMinor += p.amountMinor;
    entry.count += 1;
    methodMap.set(p.method, entry);
  }

  const monthlyMap = new Map<string, { cashCollectedMinor: number; expensesMinor: number; withdrawalsMinor: number }>();
  for (const p of periodPayments) {
    const month = p.receivedAt.toISOString().slice(0, 7);
    const entry = monthlyMap.get(month) ?? { cashCollectedMinor: 0, expensesMinor: 0, withdrawalsMinor: 0 };
    entry.cashCollectedMinor += p.amountMinor;
    monthlyMap.set(month, entry);
  }
  for (const exp of periodExpenses) {
    const month = exp.incurredAt.toISOString().slice(0, 7);
    const entry = monthlyMap.get(month) ?? { cashCollectedMinor: 0, expensesMinor: 0, withdrawalsMinor: 0 };
    if (exp.kind === "owner_withdrawal") entry.withdrawalsMinor += exp.amountMinor;
    else entry.expensesMinor += exp.amountMinor;
    monthlyMap.set(month, entry);
  }

  const totalBusinessCosts = directCogsMinor + operatingExpensesMinor;
  const accrualNetProfitMinor = bookedRevenueMinor - totalBusinessCosts;
  const cashOperatingProfitMinor = cashCollectedMinor - totalBusinessCosts;
  const netCashFlowMinor = cashOperatingProfitMinor - ownerWithdrawalsMinor;

  return {
    currency: "GHS",
    bookedRevenueMinor,
    bookedOrdersCount: periodOrders.length,
    cashCollectedMinor,
    accountsReceivableMinor,
    directCogsMinor,
    operatingExpensesMinor,
    accrualNetProfitMinor,
    cashOperatingProfitMinor,
    ownerWithdrawalsMinor,
    netCashFlowMinor,
    activeOrdersCount,
    activeGarmentUnitsCount,
    deliveredOrdersCount: completedOrders.filter(({ deliveredAt }) =>
      (!options?.from || deliveredAt >= options.from) && (!options?.to || deliveredAt <= options.to)).length,
    deliveredGarmentUnits: periodDeliveries,
    paymentMethodBreakdown: Array.from(methodMap.entries()).map(([method, stats]) => ({
      method,
      amountMinor: stats.amountMinor,
      count: stats.count,
    })),
    monthlySeries: Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, stats]) => ({ month, ...stats })),
  };
}
