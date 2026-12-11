import {
  createWorkspacePendingAction,
  getWorkspaceCatalogItems,
  getWorkspaceContacts,
  getWorkspaceFinancialSummary,
  getWorkspaceMemberships,
  getWorkspaceTeamMembers,
  listWorkspaceAppointments,
  listWorkspaceAvailabilityBlocks,
  listWorkspaceMeasurements,
  listWorkspaceOrders,
  listWorkspaceTasks,
} from "@luna/database";
import {
  appointmentCreateActionKind,
  appointmentProposalSchema,
  countPopulatedMeasurements,
  expenseCreateActionKind,
  expenseProposalSchema,
  formatCurrencyMinor,
  garmentStageProposalSchema,
  garmentStageUpdateActionKind,
  measurementCreateActionKind,
  measurementProposalSchema,
  orderCreateActionKind,
  orderProposalSchema,
  paymentProposalSchema,
  paymentRecordActionKind,
  taskCreateActionKind,
  taskCreateProposalSchema,
  taskUpdateActionKind,
  taskUpdateProposalSchema,
} from "@luna/domain";
import { tool } from "ai";
import { z } from "zod";

export interface WorkspaceAgentContext {
  workspaceId: string;
  memberId: string;
}

const dataAccess = {
  createWorkspacePendingAction,
  getWorkspaceCatalogItems,
  getWorkspaceContacts,
  getWorkspaceFinancialSummary,
  getWorkspaceMemberships,
  getWorkspaceTeamMembers,
  listWorkspaceAppointments,
  listWorkspaceAvailabilityBlocks,
  listWorkspaceMeasurements,
  listWorkspaceOrders,
  listWorkspaceTasks,
};

export type WorkspaceAgentDataAccess = typeof dataAccess;

async function requireWorkspaceMembership(
  context: WorkspaceAgentContext,
  access: WorkspaceAgentDataAccess,
) {
  const memberships = await access.getWorkspaceMemberships(context.memberId);
  const membership = memberships.find((value) => value.workspaceId === context.workspaceId);
  if (!membership) throw new Error("Workspace membership is no longer active");
  return membership;
}

async function createPendingProposal(
  context: WorkspaceAgentContext,
  access: WorkspaceAgentDataAccess,
  input: {
    actionKind: string;
    summary: string;
    details: string[];
    payload: Record<string, unknown>;
  },
) {
  const action = await access.createWorkspacePendingAction(context.workspaceId, {
    proposedByUserId: context.memberId,
    channel: "pwa",
    actionKind: input.actionKind,
    summary: input.summary,
    payload: input.payload,
  });
  return {
    proposalId: action.id,
    actionKind: input.actionKind,
    summary: action.summary,
    details: input.details,
    status: action.status,
    expiresAt: action.expiresAt,
    message: "No business data changed. A workspace member must confirm this proposal.",
  };
}

function ghs(amount: number): string {
  return formatCurrencyMinor(Math.round(amount * 100), "GHS");
}

const dateRangeSchema = z.object({
  from: z.string().datetime({ offset: true }),
  to: z.string().datetime({ offset: true }),
}).refine(({ from, to }) => new Date(from) <= new Date(to), "The start must be before the end");

export function createWorkspaceAgentTools(
  context: WorkspaceAgentContext,
  access: WorkspaceAgentDataAccess = dataAccess,
) {
  return {
    searchContacts: tool({
      description: "Find contacts in this workspace by name, phone, email, or note. This tool only reads data.",
      inputSchema: z.object({
        query: z.string().trim().min(2).max(100),
        limit: z.number().int().min(1).max(20).default(10),
      }),
      execute: async ({ query, limit }) => {
        await requireWorkspaceMembership(context, access);
        const normalizedQuery = query.toLocaleLowerCase();
        const contacts = await access.getWorkspaceContacts(context.workspaceId);
        return contacts
          .filter((contact) => [
            contact.displayName,
            contact.phone,
            contact.email,
            contact.notes,
          ].some((value) => value?.toLocaleLowerCase().includes(normalizedQuery)))
          .slice(0, limit)
          .map(({ id, displayName, phone, email, labels, notes, outreachConsent }) => ({
            id,
            displayName,
            phone,
            email,
            labels,
            notes,
            outreachConsent,
          }));
      },
    }),
    getClientMeasurements: tool({
      description: "Read the measurement history for one contact in this workspace. This tool only reads data.",
      inputSchema: z.object({ contactId: z.string().uuid() }),
      execute: async ({ contactId }) => {
        await requireWorkspaceMembership(context, access);
        const measurements = await access.listWorkspaceMeasurements(context.workspaceId, { contactId, limit: 20 });
        return measurements.map(({ measurementFileKey: _fileKey, notionPageId: _pageId, ...measurement }) => measurement);
      },
    }),
    proposeMeasurements: tool({
      description: "Prepare a client's measurements for staff review. Preserve Cimantikos slash notation exactly. For sleeve length, 16/25 means 16 for three-quarter length and 25 for full length; it is not a fraction. No measurement record is created before staff confirmation.",
      inputSchema: measurementProposalSchema,
      execute: async (proposal) => {
        await requireWorkspaceMembership(context, access);
        const contact = (await access.getWorkspaceContacts(context.workspaceId))
          .find((value) => value.id === proposal.contactId);
        if (!contact) throw new Error("Contact is not available in this workspace");

        const summary = `Record ${countPopulatedMeasurements(proposal)} measurements for ${contact.displayName}`;
        return createPendingProposal(context, access, {
          actionKind: measurementCreateActionKind,
          summary,
          details: [
            `Contact: ${contact.displayName}`,
            `Capture: ${proposal.captureMode === "in_person" ? "In person" : "Virtual"}`,
            ...Object.entries(proposal)
              .filter(([key, value]) => key !== "contactId" && key !== "captureMode" && key !== "notes" && value)
              .map(([key, value]) => `${key}: ${String(value)}`),
            ...(proposal.notes ? [`Notes: ${proposal.notes}`] : []),
          ],
          payload: proposal,
        });
      },
    }),
    searchOrders: tool({
      description: "Find orders by order number, group name, contact, or production stage. Prices and payment details are not included.",
      inputSchema: z.object({
        query: z.string().trim().min(2).max(100),
        limit: z.number().int().min(1).max(20).default(10),
      }),
      execute: async ({ query, limit }) => {
        await requireWorkspaceMembership(context, access);
        const normalizedQuery = query.toLocaleLowerCase();
        const orders = await access.listWorkspaceOrders(context.workspaceId, 100);
        return orders
          .filter((order) => [
            order.orderNumber,
            order.groupTitle,
            order.contactName,
            order.status,
            ...order.garments.map((garment) => `${garment.garmentType} ${garment.productionStage} ${garment.recipientName ?? ""}`),
          ].some((value) => value?.toLocaleLowerCase().includes(normalizedQuery)))
          .slice(0, limit)
          .map(({ id, orderNumber, orderKind, groupTitle, contactName, eventDate, status, garmentUnitsCount, readyUnitsCount, garments }) => ({
            id,
            orderNumber,
            orderKind,
            groupTitle,
            contactName,
            eventDate,
            status,
            garmentUnitsCount,
            readyUnitsCount,
            garments: garments.slice(0, 20).map(({ garmentType, quantity, productionStage, targetDate, recipientName }) => ({
              garmentType,
              quantity,
              productionStage,
              targetDate,
              recipientName,
            })),
          }));
      },
    }),
    listAppointments: tool({
      description: "Read appointments in this workspace for a date range. This tool only reads data.",
      inputSchema: dateRangeSchema,
      execute: async ({ from, to }) => {
        await requireWorkspaceMembership(context, access);
        const appointments = await access.listWorkspaceAppointments(context.workspaceId, 300);
        const start = new Date(from).getTime();
        const end = new Date(to).getTime();
        return appointments
          .filter((appointment) => {
            const startsAt = new Date(appointment.startsAt).getTime();
            return startsAt >= start && startsAt <= end;
          })
          .slice(0, 50)
          .map(({ id, contactId, contactName, serviceName, startsAt, endsAt, status, partySize }) => ({
            id,
            contactId,
            contactName,
            serviceName,
            startsAt,
            endsAt,
            status,
            partySize,
          }));
      },
    }),
    listAvailability: tool({
      description: "Read staff availability blocks in this workspace for a date range. This tool only reads data.",
      inputSchema: dateRangeSchema,
      execute: async ({ from, to }) => {
        await requireWorkspaceMembership(context, access);
        const blocks = await access.listWorkspaceAvailabilityBlocks(context.workspaceId, 200);
        const start = new Date(from).getTime();
        const end = new Date(to).getTime();
        return blocks
          .filter((block) => new Date(block.startsAt).getTime() <= end && new Date(block.endsAt).getTime() >= start)
          .slice(0, 50)
          .map(({ id, userId, kind, title, startsAt, endsAt }) => ({ id, userId, kind, title, startsAt, endsAt }));
      },
    }),
    listTasks: tool({
      description: "Read tasks in this workspace, optionally filtered by status. This tool only reads data.",
      inputSchema: z.object({
        status: z.enum(["open", "in_progress", "done", "cancelled"]).optional(),
        limit: z.number().int().min(1).max(50).default(20),
      }),
      execute: async ({ status, limit }) => {
        await requireWorkspaceMembership(context, access);
        const tasks = await access.listWorkspaceTasks(context.workspaceId, 100);
        return tasks
          .filter((task) => !status || task.status === status)
          .slice(0, limit)
          .map(({ id, contactName, orderNumber, assignedTo, assigneeName, title, description, status: taskStatus, priority, dueAt }) => ({
            id,
            contactName,
            orderNumber,
            assignedTo,
            assigneeName,
            title,
            description,
            status: taskStatus,
            priority,
            dueAt,
          }));
      },
    }),
    getFinancialSummary: tool({
      description: "Read the workspace financial summary for a date range. This tool only reads data.",
      inputSchema: dateRangeSchema,
      execute: async ({ from, to }) => {
        const membership = await requireWorkspaceMembership(context, access);
        if (membership.role !== "owner" && membership.role !== "admin") {
          throw new Error("Only workspace owners and admins can read financial summaries");
        }
        return access.getWorkspaceFinancialSummary(context.workspaceId, {
          from: new Date(from),
          to: new Date(to),
        });
      },
    }),
    listTeamMembers: tool({
      description: "List active staff in this workspace. Use returned user IDs only when assigning a task.",
      inputSchema: z.object({}),
      execute: async () => {
        await requireWorkspaceMembership(context, access);
        const members = await access.getWorkspaceTeamMembers(context.workspaceId);
        return members.map(({ userId, name, role }) => ({ userId, name, role }));
      },
    }),
    proposeOrder: tool({
      description: "Prepare an individual or group/groomsmen order for staff review. Use only prices staff explicitly gave in GHS; never invent or convert a price. No order is created until a member confirms the proposal.",
      inputSchema: orderProposalSchema,
      execute: async (proposal) => {
        await requireWorkspaceMembership(context, access);
        const contacts = await access.getWorkspaceContacts(context.workspaceId);
        const contactsById = new Map(contacts.map((contact) => [contact.id, contact]));
        const buyer = contactsById.get(proposal.contactId);
        if (!buyer) throw new Error("Contact is not available in this workspace");
        for (const garment of proposal.garments) {
          if (garment.recipientContactId && !contactsById.has(garment.recipientContactId)) {
            throw new Error("A garment recipient is not available in this workspace");
          }
        }

        const measurementIds = proposal.garments.flatMap((garment) => garment.measurementId ? [garment.measurementId] : []);
        if (measurementIds.length > 0) {
          const measurements = await access.listWorkspaceMeasurements(context.workspaceId, { limit: 300 });
          const measurementOwners = new Map(measurements.map((measurement) => [measurement.id, measurement.contactId]));
          for (const garment of proposal.garments) {
            if (!garment.measurementId) continue;
            if (measurementOwners.get(garment.measurementId) !== (garment.recipientContactId ?? proposal.contactId)) {
              throw new Error("A garment measurement must belong to its recipient in this workspace");
            }
          }
        }

        const catalogItemIds = proposal.garments.flatMap((garment) => garment.catalogItemId ? [garment.catalogItemId] : []);
        if (catalogItemIds.length > 0) {
          const catalog = await access.getWorkspaceCatalogItems(context.workspaceId);
          const availableIds = new Set(catalog.map((item) => item.id));
          if (catalogItemIds.some((id) => !availableIds.has(id))) {
            throw new Error("A catalogue item is not available in this workspace");
          }
        }

        const totalGhs = proposal.garments.reduce((sum, garment) => sum + garment.unitPriceGhs * garment.quantity, 0);
        const kindLabel = proposal.orderKind === "group" ? `Group order: ${proposal.groupTitle}` : "Individual order";
        const summary = `${kindLabel} for ${buyer.displayName}`;
        return createPendingProposal(context, access, {
          actionKind: orderCreateActionKind,
          summary,
          details: [
            `Buyer: ${buyer.displayName}`,
            ...(proposal.orderKind === "group" ? [`Group: ${proposal.groupTitle}`] : []),
            ...(proposal.eventDate ? [`Event date: ${proposal.eventDate}`] : []),
            ...proposal.garments.map((garment) => {
              const recipient = garment.recipientContactId
                ? contactsById.get(garment.recipientContactId)?.displayName
                : garment.recipientLabel;
              return `${garment.garmentType}${recipient ? ` for ${recipient}` : ""} · ${garment.quantity} × ${ghs(garment.unitPriceGhs)}`;
            }),
            `Total: ${ghs(totalGhs)}`,
            ...(proposal.notes ? [`Notes: ${proposal.notes}`] : []),
          ],
          payload: proposal,
        });
      },
    }),
    proposeGarmentStage: tool({
      description: "Prepare a garment production-stage or tailor-assignment change for staff review. No garment is changed until a workspace member confirms the proposal.",
      inputSchema: garmentStageProposalSchema,
      execute: async (proposal) => {
        await requireWorkspaceMembership(context, access);
        const orders = await access.listWorkspaceOrders(context.workspaceId, 100);
        const found = orders.flatMap((order) => order.garments.map((garment) => ({ order, garment })))
          .find(({ garment }) => garment.id === proposal.garmentId);
        if (!found) throw new Error("Garment is not available in this workspace");
        const summary = `Move ${found.garment.garmentType} on ${found.order.orderNumber} to ${proposal.stage}`;
        return createPendingProposal(context, access, {
          actionKind: garmentStageUpdateActionKind,
          summary,
          details: [
            `Order: ${found.order.orderNumber}`,
            `Garment: ${found.garment.garmentType}`,
            `Current stage: ${found.garment.productionStage}`,
            `New stage: ${proposal.stage}`,
            ...(proposal.assignedTailor !== undefined ? [`Tailor: ${proposal.assignedTailor || "Unassigned"}`] : []),
          ],
          payload: proposal,
        });
      },
    }),
    proposePayment: tool({
      description: "Prepare an incoming payment record for an existing order. Amounts are GHS. Use only an amount stated by staff; no payment is recorded until a workspace member confirms.",
      inputSchema: paymentProposalSchema,
      execute: async (proposal) => {
        await requireWorkspaceMembership(context, access);
        const order = (await access.listWorkspaceOrders(context.workspaceId, 100))
          .find((value) => value.id === proposal.orderId);
        if (!order) throw new Error("Order is not available in this workspace");
        const summary = `Record ${ghs(proposal.amountGhs)} payment for ${order.orderNumber}`;
        return createPendingProposal(context, access, {
          actionKind: paymentRecordActionKind,
          summary,
          details: [
            `Order: ${order.orderNumber}`,
            `Customer: ${order.contactName}`,
            `Amount: ${ghs(proposal.amountGhs)}`,
            `Method: ${proposal.method.replace("_", " ")}`,
            ...(proposal.receivedAt ? [`Received: ${proposal.receivedAt}`] : []),
            ...(proposal.reference ? [`Reference: ${proposal.reference}`] : []),
            ...(proposal.notes ? [`Notes: ${proposal.notes}`] : []),
          ],
          payload: proposal,
        });
      },
    }),
    proposeOutgoingEntry: tool({
      description: "Prepare a business-expense or owner-withdrawal record for owner/admin review. Amounts are GHS. Only owners and admins can stage or confirm this. No expense or withdrawal is written before confirmation.",
      inputSchema: expenseProposalSchema,
      execute: async (proposal) => {
        const membership = await requireWorkspaceMembership(context, access);
        if (membership.role !== "owner" && membership.role !== "admin") {
          throw new Error("Only workspace owners and admins can propose outgoing financial entries");
        }
        const order = proposal.orderId
          ? (await access.listWorkspaceOrders(context.workspaceId, 100)).find((value) => value.id === proposal.orderId)
          : null;
        if (proposal.orderId && !order) throw new Error("Order is not available in this workspace");
        const kindLabel = proposal.kind === "owner_withdrawal" ? "Owner withdrawal" : "Business expense";
        const summary = `${kindLabel}: ${ghs(proposal.amountGhs)} · ${proposal.category}`;
        return createPendingProposal(context, access, {
          actionKind: expenseCreateActionKind,
          summary,
          details: [
            `Type: ${kindLabel}`,
            `Category: ${proposal.category}`,
            `Description: ${proposal.description}`,
            `Amount: ${ghs(proposal.amountGhs)}`,
            `Method: ${proposal.method.replace("_", " ")}`,
            ...(proposal.recipientName ? [`Recipient: ${proposal.recipientName}`] : []),
            ...(order ? [`Order: ${order.orderNumber}`] : []),
            ...(proposal.incurredAt ? [`Date: ${proposal.incurredAt}`] : []),
            ...(proposal.reference ? [`Reference: ${proposal.reference}`] : []),
          ],
          payload: proposal,
        });
      },
    }),
    proposeTask: tool({
      description: "Prepare a new workspace task for staff review. No task is created until a workspace member confirms the proposal.",
      inputSchema: taskCreateProposalSchema,
      execute: async (proposal) => {
        await requireWorkspaceMembership(context, access);
        const contacts = await access.getWorkspaceContacts(context.workspaceId);
        const contact = proposal.contactId ? contacts.find((value) => value.id === proposal.contactId) : null;
        if (proposal.contactId && !contact) throw new Error("Contact is not available in this workspace");
        const order = proposal.orderId
          ? (await access.listWorkspaceOrders(context.workspaceId, 100)).find((value) => value.id === proposal.orderId)
          : null;
        if (proposal.orderId && !order) throw new Error("Order is not available in this workspace");
        const team = proposal.assignedTo ? await access.getWorkspaceTeamMembers(context.workspaceId) : [];
        const assignee = proposal.assignedTo ? team.find((value) => value.userId === proposal.assignedTo) : null;
        if (proposal.assignedTo && !assignee) throw new Error("Assignee is not a member of this workspace");
        return createPendingProposal(context, access, {
          actionKind: taskCreateActionKind,
          summary: `Create task: ${proposal.title}`,
          details: [
            `Title: ${proposal.title}`,
            ...(proposal.description ? [`Description: ${proposal.description}`] : []),
            ...(contact ? [`Contact: ${contact.displayName}`] : []),
            ...(order ? [`Order: ${order.orderNumber}`] : []),
            ...(assignee ? [`Assigned to: ${assignee.name}`] : []),
            `Priority: ${proposal.priority}`,
            ...(proposal.dueAt ? [`Due: ${proposal.dueAt}`] : []),
          ],
          payload: proposal,
        });
      },
    }),
    proposeTaskUpdate: tool({
      description: "Prepare changes to a workspace task for staff review. Only provided fields change. No task is changed until a member confirms.",
      inputSchema: taskUpdateProposalSchema,
      execute: async (proposal) => {
        await requireWorkspaceMembership(context, access);
        const tasks = await access.listWorkspaceTasks(context.workspaceId, 100);
        const task = tasks.find((value) => value.id === proposal.taskId);
        if (!task) throw new Error("Task is not available in this workspace");
        if (proposal.changes.assignedTo) {
          const team = await access.getWorkspaceTeamMembers(context.workspaceId);
          if (!team.some((value) => value.userId === proposal.changes.assignedTo)) {
            throw new Error("Assignee is not a member of this workspace");
          }
        }
        const changeDetails = Object.entries(proposal.changes)
          .map(([key, value]) => `${key}: ${value ?? "Unassigned"}`);
        return createPendingProposal(context, access, {
          actionKind: taskUpdateActionKind,
          summary: `Update task: ${task.title}`,
          details: [`Current status: ${task.status}`, ...changeDetails],
          payload: proposal,
        });
      },
    }),
    proposeAppointment: tool({
      description: "Prepare an appointment proposal for staff review. This does not create or change a booking.",
      inputSchema: appointmentProposalSchema,
      execute: async (proposal) => {
        await requireWorkspaceMembership(context, access);
        const contact = (await access.getWorkspaceContacts(context.workspaceId))
          .find((value) => value.id === proposal.contactId);
        if (!contact) throw new Error("Contact is not available in this workspace");

        const summary = `Book ${proposal.serviceName} with ${contact.displayName} at ${proposal.startsAt}`;
        return createPendingProposal(context, access, {
          actionKind: appointmentCreateActionKind,
          summary,
          details: [
            `Contact: ${contact.displayName}`,
            `Service: ${proposal.serviceName}`,
            `Starts: ${proposal.startsAt}`,
            `Ends: ${proposal.endsAt}`,
            `Party size: ${proposal.partySize}`,
            ...(proposal.notes ? [`Notes: ${proposal.notes}`] : []),
          ],
          payload: proposal,
        });
      },
    }),
  };
}
