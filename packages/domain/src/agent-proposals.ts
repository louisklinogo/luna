import { z } from "zod";

const uuid = z.string().uuid();
const nullableDateTime = z.string().datetime({ offset: true }).nullable().optional();
const currencyAmountGhs = z.number()
  .finite()
  .min(0)
  .max(21_474_836.47)
  .refine((amount) => Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6, "Use no more than two decimal places");

export const orderCreateActionKind = "order.create" as const;
export const garmentStageUpdateActionKind = "garment.stage.update" as const;
export const paymentRecordActionKind = "payment.record" as const;
export const expenseCreateActionKind = "expense.create" as const;
export const taskCreateActionKind = "task.create" as const;
export const taskUpdateActionKind = "task.update" as const;

const orderGarmentProposalSchema = z.object({
  recipientContactId: uuid.nullable().optional(),
  recipientLabel: z.string().trim().max(100).nullable().optional(),
  measurementId: uuid.nullable().optional(),
  catalogItemId: uuid.nullable().optional(),
  garmentType: z.string().trim().min(1).max(100),
  quantity: z.number().int().min(1).max(100).default(1),
  fabricNotes: z.string().trim().max(1000).nullable().optional(),
  assignedTailor: z.string().trim().max(120).nullable().optional(),
  unitPriceGhs: currencyAmountGhs,
  targetDate: nullableDateTime,
});

const orderProposalFields = {
  contactId: uuid,
  eventDate: nullableDateTime,
  notes: z.string().trim().max(2000).nullable().optional(),
  garments: z.array(orderGarmentProposalSchema).min(1).max(50),
};

export const orderProposalSchema = z.discriminatedUnion("orderKind", [
  z.object({ orderKind: z.literal("individual"), ...orderProposalFields }),
  z.object({
    orderKind: z.literal("group"),
    groupTitle: z.string().trim().min(1).max(160),
    ...orderProposalFields,
  }),
]).superRefine((proposal, context) => {
  if (proposal.orderKind === "group") {
    const recipients = new Set<string>();
    proposal.garments.forEach((garment, index) => {
      if (garment.recipientContactId) {
        recipients.add(`contact:${garment.recipientContactId}`);
      } else if (garment.recipientLabel) {
        recipients.add(`label:${garment.recipientLabel.toLocaleLowerCase()}`);
      } else {
        context.addIssue({
          code: "custom",
          path: ["garments", index, "recipientLabel"],
          message: "Name each group-order recipient",
        });
      }
    });
    if (recipients.size < 2) {
      context.addIssue({ code: "custom", path: ["garments"], message: "A group order must include at least two recipients" });
    }
  }

  const totalMinor = proposal.garments.reduce(
    (total, garment) => total + Math.round(garment.unitPriceGhs * 100) * garment.quantity,
    0,
  );
  if (!Number.isSafeInteger(totalMinor) || totalMinor > 2_147_483_647) {
    context.addIssue({ code: "custom", path: ["garments"], message: "Order total exceeds the supported amount" });
  }
});

export type OrderProposalInput = z.input<typeof orderProposalSchema>;
export type OrderProposal = z.output<typeof orderProposalSchema>;

export const garmentStageProposalSchema = z.object({
  garmentId: uuid,
  stage: z.enum(["cutting", "sewing", "fitting", "finishing", "ready", "delivered"]),
  assignedTailor: z.string().trim().max(120).nullable().optional(),
});

export type GarmentStageProposal = z.output<typeof garmentStageProposalSchema>;

export const paymentProposalSchema = z.object({
  orderId: uuid,
  amountGhs: currencyAmountGhs.refine((amount) => amount > 0, "Payment must be greater than zero"),
  method: z.enum(["momo", "bank_transfer", "cash", "card"]),
  receivedAt: nullableDateTime,
  reference: z.string().trim().max(160).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type PaymentProposalInput = z.input<typeof paymentProposalSchema>;
export type PaymentProposal = z.output<typeof paymentProposalSchema>;

export const expenseProposalSchema = z.object({
  kind: z.enum(["business_expense", "owner_withdrawal"]),
  orderId: uuid.nullable().optional(),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(1000),
  recipientName: z.string().trim().max(160).nullable().optional(),
  amountGhs: currencyAmountGhs.refine((amount) => amount > 0, "Amount must be greater than zero"),
  method: z.enum(["momo", "bank_transfer", "cash", "card"]),
  incurredAt: nullableDateTime,
  reference: z.string().trim().max(160).nullable().optional(),
});

export type ExpenseProposalInput = z.input<typeof expenseProposalSchema>;
export type ExpenseProposal = z.output<typeof expenseProposalSchema>;

export const taskCreateProposalSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  contactId: uuid.nullable().optional(),
  orderId: uuid.nullable().optional(),
  assignedTo: z.string().trim().min(1).max(200).nullable().optional(),
  priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
  dueAt: nullableDateTime,
});

export type TaskCreateProposalInput = z.input<typeof taskCreateProposalSchema>;
export type TaskCreateProposal = z.output<typeof taskCreateProposalSchema>;

export const taskUpdateProposalSchema = z.object({
  taskId: uuid,
  changes: z.object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    assignedTo: z.string().trim().min(1).max(200).nullable().optional(),
    priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
    status: z.enum(["open", "in_progress", "done", "cancelled"]).optional(),
    dueAt: z.string().datetime({ offset: true }).nullable().optional(),
  }).refine((changes) => Object.keys(changes).length > 0, "Choose at least one task change"),
});

export type TaskUpdateProposalInput = z.input<typeof taskUpdateProposalSchema>;
export type TaskUpdateProposal = z.output<typeof taskUpdateProposalSchema>;
