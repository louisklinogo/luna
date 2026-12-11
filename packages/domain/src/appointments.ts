import { z } from "zod";

export const appointmentCreateActionKind = "appointment.create" as const;

export const appointmentProposalSchema = z.object({
  contactId: z.string().uuid(),
  catalogItemId: z.string().uuid().nullable().optional(),
  serviceName: z.string().trim().min(1).max(120),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }).optional(),
  notes: z.string().trim().max(1000).optional(),
  partySize: z.number().int().min(1).max(30).default(1),
}).superRefine((value, context) => {
  if (value.endsAt && new Date(value.endsAt) <= new Date(value.startsAt)) {
    context.addIssue({ code: "custom", path: ["endsAt"], message: "The end must be after the start" });
  }
}).transform(({ endsAt, ...value }) => ({
  ...value,
  endsAt: endsAt ?? new Date(new Date(value.startsAt).getTime() + 45 * 60_000).toISOString(),
}));

export type AppointmentProposalInput = z.input<typeof appointmentProposalSchema>;
export type AppointmentProposal = z.output<typeof appointmentProposalSchema>;
