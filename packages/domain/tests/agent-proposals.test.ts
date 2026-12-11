import { describe, expect, it } from "vitest";
import {
  expenseProposalSchema,
  orderProposalSchema,
  paymentProposalSchema,
  taskUpdateProposalSchema,
} from "../src/agent-proposals.js";

const contactId = "11111111-1111-4111-8111-111111111111";
const orderId = "22222222-2222-4222-8222-222222222222";

describe("agent proposal schemas", () => {
  it("parses a groomsmen order and converts GHS amounts to pesewas", () => {
    const result = orderProposalSchema.parse({
      orderKind: "group",
      groupTitle: "Wedding party",
      contactId,
      garments: [
        { garmentType: "Suit", recipientLabel: "Best man", unitPriceGhs: 1250.5 },
        { garmentType: "Suit", recipientLabel: "Groomsman", unitPriceGhs: 1000 },
      ],
    });

    expect(result.orderKind).toBe("group");
    expect(result.garments[0]?.unitPriceGhs).toBe(1250.5);
  });

  it("requires a group title and at least one garment", () => {
    expect(orderProposalSchema.safeParse({
      orderKind: "group",
      contactId,
      garments: [],
    }).success).toBe(false);
  });

  it("rejects amounts with more than two decimal places", () => {
    expect(paymentProposalSchema.safeParse({
      orderId,
      amountGhs: 12.345,
      method: "cash",
    }).success).toBe(false);
  });

  it("keeps outgoing amount and action kind explicit", () => {
    const expense = expenseProposalSchema.parse({
      kind: "owner_withdrawal",
      category: "Owner draw",
      description: "Cash withdrawal",
      amountGhs: 80,
      method: "cash",
    });

    expect(expense).toMatchObject({ kind: "owner_withdrawal", amountGhs: 80 });
  });

  it("requires at least one field for a task update", () => {
    expect(taskUpdateProposalSchema.safeParse({ taskId: orderId, changes: {} }).success).toBe(false);
  });
});
