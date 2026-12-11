import { describe, expect, it } from "vitest";
import { appointmentProposalSchema } from "../src/appointments.js";

describe("appointment proposal", () => {
  it("normalizes text and fills a 45-minute duration and party size", () => {
    expect(appointmentProposalSchema.parse({
      contactId: "6e6a3553-b19d-4f21-b3fc-0c4daff1922e",
      serviceName: "  Suit fitting  ",
      startsAt: "2026-12-10T10:30:00+00:00",
    })).toEqual({
      contactId: "6e6a3553-b19d-4f21-b3fc-0c4daff1922e",
      serviceName: "Suit fitting",
      startsAt: "2026-12-10T10:30:00+00:00",
      endsAt: "2026-12-10T11:15:00.000Z",
      partySize: 1,
    });
  });

  it("rejects an end that does not follow the start", () => {
    expect(appointmentProposalSchema.safeParse({
      contactId: "6e6a3553-b19d-4f21-b3fc-0c4daff1922e",
      serviceName: "Suit fitting",
      startsAt: "2026-12-10T11:15:00Z",
      endsAt: "2026-12-10T10:30:00Z",
    }).success).toBe(false);
  });
});
