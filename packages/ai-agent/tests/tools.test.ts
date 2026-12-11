import type { WorkspaceMembership, WorkspaceContactRecord } from "@luna/database";
import {
  appointmentCreateActionKind,
  appointmentProposalSchema,
  expenseCreateActionKind,
  expenseProposalSchema,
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
import { describe, expect, it, vi } from "vitest";
import { createWorkspaceAgentTools, type WorkspaceAgentDataAccess } from "../src/tools.js";

const member: WorkspaceMembership = {
  workspaceId: "4d171b04-0faa-4ba1-a0af-89e861e86310",
  name: "Cimantikos",
  industry: "fashion",
  timezone: "Africa/Accra",
  role: "owner",
};

const contact: WorkspaceContactRecord = {
  id: "6e6a3553-b19d-4f21-b3fc-0c4daff1922e",
  displayName: "Abeiku Mensah",
  fullName: "Abeiku Mensah",
  phone: "+233200000000",
  email: "abeiku@example.com",
  whatsappChatId: null,
  labels: [],
  notes: "Prefers evening fittings",
  outreachConsent: false,
  lastOutreachAt: null,
  createdAt: "2026-12-10T00:00:00.000Z",
};

const executeOptions = { toolCallId: "test-call", messages: [] } as const;
const orderId = "5b8d76d4-4246-4c88-a7e9-6e3cf1ef18bd";
const garmentId = "e45f7195-eaec-4216-bb76-6c2bfa6df291";
const taskId = "fbb717e5-73e4-47ed-9fc3-4e5954beef5e";
const proposalAction = {
  id: "e41e7f13-2360-4a8d-b25d-12a018a2a2f3",
  summary: "A proposal for staff review",
  status: "pending",
  expiresAt: "2026-12-10T11:30:00.000Z",
};
const order = {
  id: orderId,
  orderNumber: "CMK-2026-0001",
  orderKind: "individual",
  groupTitle: null,
  contactName: contact.displayName,
  eventDate: null,
  garments: [{
    id: garmentId,
    garmentType: "Suit",
    productionStage: "cutting",
    quantity: 1,
    recipientName: contact.displayName,
  }],
};

function makeAccess(overrides: Record<string, unknown> = {}) {
  return {
    getWorkspaceMemberships: vi.fn().mockResolvedValue([member]),
    getWorkspaceContacts: vi.fn().mockResolvedValue([contact]),
    getWorkspaceTeamMembers: vi.fn().mockResolvedValue([{ userId: "member-1", name: "Abeiku", role: "owner" }]),
    getWorkspaceCatalogItems: vi.fn().mockResolvedValue([]),
    getWorkspaceFinancialSummary: vi.fn(),
    listWorkspaceAppointments: vi.fn().mockResolvedValue([]),
    listWorkspaceAvailabilityBlocks: vi.fn().mockResolvedValue([]),
    listWorkspaceMeasurements: vi.fn().mockResolvedValue([]),
    listWorkspaceOrders: vi.fn().mockResolvedValue([order]),
    listWorkspaceTasks: vi.fn().mockResolvedValue([{
      id: taskId,
      title: "Prepare fitting",
      status: "open",
      priority: "normal",
      assignedTo: null,
      dueAt: null,
    }]),
    createWorkspacePendingAction: vi.fn().mockResolvedValue(proposalAction),
    ...overrides,
  } as unknown as WorkspaceAgentDataAccess;
}

describe("workspace agent tools", () => {
  it("reads only after confirming the member still belongs to the workspace", async () => {
    const access = {
      getWorkspaceMemberships: vi.fn().mockResolvedValue([member]),
      getWorkspaceContacts: vi.fn().mockResolvedValue([contact]),
    } as unknown as WorkspaceAgentDataAccess;
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);

    const result = await tools.searchContacts.execute?.(
      { query: "Abeiku", limit: 10 },
      executeOptions,
    );

    expect(access.getWorkspaceMemberships).toHaveBeenCalledWith("member-1");
    expect(access.getWorkspaceContacts).toHaveBeenCalledWith(member.workspaceId);
    expect(result).toEqual([{
      id: contact.id,
      displayName: "Abeiku Mensah",
      phone: "+233200000000",
      email: "abeiku@example.com",
      labels: [],
      notes: "Prefers evening fittings",
      outreachConsent: false,
    }]);
  });

  it("rejects an expired workspace membership before reading records", async () => {
    const access = {
      getWorkspaceMemberships: vi.fn().mockResolvedValue([]),
      getWorkspaceContacts: vi.fn().mockResolvedValue([contact]),
    } as unknown as WorkspaceAgentDataAccess;
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);

    await expect(tools.searchContacts.execute?.(
      { query: "Abeiku", limit: 10 },
      executeOptions,
    )).rejects.toThrow("Workspace membership is no longer active");
    expect(access.getWorkspaceContacts).not.toHaveBeenCalled();
  });

  it("limits financial summaries to workspace owners and admins", async () => {
    const access = {
      getWorkspaceMemberships: vi.fn().mockResolvedValue([{ ...member, role: "member" }]),
      getWorkspaceFinancialSummary: vi.fn(),
    } as unknown as WorkspaceAgentDataAccess;
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);

    await expect(tools.getFinancialSummary.execute?.(
      { from: "2026-12-01T00:00:00Z", to: "2026-12-10T00:00:00Z" },
      executeOptions,
    )).rejects.toThrow("Only workspace owners and admins can read financial summaries");
    expect(access.getWorkspaceFinancialSummary).not.toHaveBeenCalled();
  });

  it("stores an appointment proposal without creating a booking", async () => {
    const action = {
      id: "e41e7f13-2360-4a8d-b25d-12a018a2a2f3",
      summary: "Book Suit fitting with Abeiku Mensah at 2026-12-10T10:30:00Z",
      status: "pending",
      expiresAt: "2026-12-10T11:30:00.000Z",
    };
    const access = {
      getWorkspaceMemberships: vi.fn().mockResolvedValue([member]),
      getWorkspaceContacts: vi.fn().mockResolvedValue([contact]),
      createWorkspacePendingAction: vi.fn().mockResolvedValue(action),
    } as unknown as WorkspaceAgentDataAccess;
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);
    const proposal = appointmentProposalSchema.parse({
      contactId: contact.id,
      serviceName: "Suit fitting",
      startsAt: "2026-12-10T10:30:00Z",
    });

    const result = await tools.proposeAppointment.execute?.(proposal, executeOptions);

    expect(tools).not.toHaveProperty("confirmAppointmentProposal");
    expect(tools).not.toHaveProperty("createWorkspaceAppointment");
    expect(result).toMatchObject({ proposalId: action.id, status: "pending" });
    expect(result?.message).toContain("No business data changed");
    expect(access.createWorkspacePendingAction).toHaveBeenCalledWith(member.workspaceId, {
      proposedByUserId: "member-1",
      channel: "pwa",
      actionKind: appointmentCreateActionKind,
      summary: action.summary,
      payload: proposal,
    });
  });

  it("does not stage a proposal for a contact outside this workspace", async () => {
    const access = {
      getWorkspaceMemberships: vi.fn().mockResolvedValue([member]),
      getWorkspaceContacts: vi.fn().mockResolvedValue([]),
      createWorkspacePendingAction: vi.fn(),
    } as unknown as WorkspaceAgentDataAccess;
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);
    const proposal = appointmentProposalSchema.parse({
      contactId: contact.id,
      serviceName: "Suit fitting",
      startsAt: "2026-12-10T10:30:00Z",
    });

    await expect(tools.proposeAppointment.execute?.(proposal, executeOptions))
      .rejects.toThrow("Contact is not available in this workspace");
    expect(access.createWorkspacePendingAction).not.toHaveBeenCalled();
  });

  it("does not stage an appointment after workspace membership is revoked", async () => {
    const access = {
      getWorkspaceMemberships: vi.fn().mockResolvedValue([]),
      getWorkspaceContacts: vi.fn(),
      createWorkspacePendingAction: vi.fn(),
    } as unknown as WorkspaceAgentDataAccess;
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);
    const proposal = appointmentProposalSchema.parse({
      contactId: contact.id,
      serviceName: "Suit fitting",
      startsAt: "2026-12-10T10:30:00Z",
    });

    await expect(tools.proposeAppointment.execute?.(proposal, executeOptions))
      .rejects.toThrow("Workspace membership is no longer active");
    expect(access.getWorkspaceContacts).not.toHaveBeenCalled();
    expect(access.createWorkspacePendingAction).not.toHaveBeenCalled();
  });

  it("stages Cimantikos measurements for confirmation without creating a record", async () => {
    const action = {
      id: "e41e7f13-2360-4a8d-b25d-12a018a2a2f3",
      summary: "Record 2 measurements for Abeiku Mensah",
      status: "pending",
      expiresAt: "2026-12-10T11:30:00.000Z",
    };
    const access = {
      getWorkspaceMemberships: vi.fn().mockResolvedValue([member]),
      getWorkspaceContacts: vi.fn().mockResolvedValue([contact]),
      createWorkspacePendingAction: vi.fn().mockResolvedValue(action),
    } as unknown as WorkspaceAgentDataAccess;
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);
    const proposal = measurementProposalSchema.parse({
      contactId: contact.id,
      captureMode: "in_person",
      sleeveLength: "16/25",
      topLength: "27/35/22",
    });

    const result = await tools.proposeMeasurements.execute?.(proposal, executeOptions);

    expect(result).toMatchObject({ proposalId: action.id, status: "pending", summary: action.summary });
    expect(result?.message).toContain("No business data changed");
    expect(tools).not.toHaveProperty("confirmMeasurementProposal");
    expect(access.createWorkspacePendingAction).toHaveBeenCalledWith(member.workspaceId, {
      proposedByUserId: "member-1",
      channel: "pwa",
      actionKind: measurementCreateActionKind,
      summary: action.summary,
      payload: proposal,
    });
  });

  it("does not stage measurements for a contact outside this workspace", async () => {
    const access = {
      getWorkspaceMemberships: vi.fn().mockResolvedValue([member]),
      getWorkspaceContacts: vi.fn().mockResolvedValue([]),
      createWorkspacePendingAction: vi.fn(),
    } as unknown as WorkspaceAgentDataAccess;
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);
    const proposal = measurementProposalSchema.parse({
      contactId: contact.id,
      captureMode: "virtual",
      sleeveLength: "16/25",
    });

    await expect(tools.proposeMeasurements.execute?.(proposal, executeOptions))
      .rejects.toThrow("Contact is not available in this workspace");
    expect(access.createWorkspacePendingAction).not.toHaveBeenCalled();
  });

  it("stages a group order with its price details and does not create the order", async () => {
    const access = makeAccess();
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);
    const proposal = orderProposalSchema.parse({
      orderKind: "group",
      groupTitle: "Wedding party",
      contactId: contact.id,
      garments: [
        { garmentType: "Suit", recipientLabel: "Best man", unitPriceGhs: 1250.5 },
        { garmentType: "Suit", recipientLabel: "Groomsman", unitPriceGhs: 1000 },
      ],
    });

    const result = await tools.proposeOrder.execute?.(proposal, executeOptions);

    expect(result).toMatchObject({ proposalId: proposalAction.id, actionKind: orderCreateActionKind, status: "pending" });
    expect(result?.details).toContain("Suit for Best man · 1 × GHS 1,250.50");
    expect(access.createWorkspacePendingAction).toHaveBeenCalledWith(member.workspaceId, expect.objectContaining({
      actionKind: orderCreateActionKind,
      payload: proposal,
    }));
    expect(tools).not.toHaveProperty("createWorkspaceOrder");
  });

  it("rejects an order recipient outside the current workspace", async () => {
    const access = makeAccess();
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);
    const proposal = orderProposalSchema.parse({
      orderKind: "individual",
      contactId: contact.id,
      garments: [{
        garmentType: "Suit",
        recipientContactId: "22222222-2222-4222-8222-222222222222",
        unitPriceGhs: 0,
      }],
    });

    await expect(tools.proposeOrder.execute?.(proposal, executeOptions))
      .rejects.toThrow("A garment recipient is not available in this workspace");
    expect(access.createWorkspacePendingAction).not.toHaveBeenCalled();
  });

  it("stages a garment stage update only for an order found in this workspace", async () => {
    const access = makeAccess();
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);
    const result = await tools.proposeGarmentStage.execute?.({ garmentId, stage: "sewing" }, executeOptions);

    expect(result).toMatchObject({ actionKind: garmentStageUpdateActionKind, status: "pending" });
    expect(result?.details).toContain("Current stage: cutting");
    expect(access.createWorkspacePendingAction).toHaveBeenCalledWith(member.workspaceId, expect.objectContaining({
      actionKind: garmentStageUpdateActionKind,
    }));
  });

  it("stages an incoming payment for an order in this workspace", async () => {
    const access = makeAccess();
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);
    const proposal = paymentProposalSchema.parse({ orderId, amountGhs: 50, method: "momo" });
    const result = await tools.proposePayment.execute?.(proposal, executeOptions);

    expect(result).toMatchObject({ actionKind: paymentRecordActionKind, status: "pending" });
    expect(result?.details).toContain("Amount: GHS 50.00");
  });

  it("requires owner/admin membership before staging an outgoing entry", async () => {
    const access = makeAccess({
      getWorkspaceMemberships: vi.fn().mockResolvedValue([{ ...member, role: "member" }]),
    });
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);
    const proposal = expenseProposalSchema.parse({
      kind: "owner_withdrawal",
      category: "Owner draw",
      description: "Monthly withdrawal",
      amountGhs: 80,
      method: "cash",
    });

    await expect(tools.proposeOutgoingEntry.execute?.(proposal, executeOptions))
      .rejects.toThrow("Only workspace owners and admins can propose outgoing financial entries");
    expect(access.createWorkspacePendingAction).not.toHaveBeenCalled();
  });

  it("stages a task assigned to a workspace member", async () => {
    const access = makeAccess();
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);
    const proposal = taskCreateProposalSchema.parse({ title: "Call about fitting", assignedTo: "member-1" });
    const result = await tools.proposeTask.execute?.(proposal, executeOptions);

    expect(result).toMatchObject({ actionKind: taskCreateActionKind, status: "pending" });
    expect(result?.details).toContain("Assigned to: Abeiku");
  });

  it("stages task updates only for an existing workspace task", async () => {
    const access = makeAccess();
    const tools = createWorkspaceAgentTools({ workspaceId: member.workspaceId, memberId: "member-1" }, access);
    const proposal = taskUpdateProposalSchema.parse({ taskId, changes: { status: "done" } });
    const result = await tools.proposeTaskUpdate.execute?.(proposal, executeOptions);

    expect(result).toMatchObject({ actionKind: taskUpdateActionKind, status: "pending" });
    expect(result?.details).toContain("status: done");
  });

});
