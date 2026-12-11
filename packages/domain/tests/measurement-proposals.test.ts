import { describe, expect, it } from "vitest";
import { MEASUREMENT_FIELD_SPECS, measurementProposalSchema } from "../src/measurements.js";

describe("measurement proposal", () => {
  it("preserves Cimantikos sleeve and garment slash notation exactly", () => {
    expect(measurementProposalSchema.parse({
      contactId: "6e6a3553-b19d-4f21-b3fc-0c4daff1922e",
      captureMode: "in_person",
      sleeveLength: " 16/25 ",
      topLength: " 27/35/22 ",
    })).toMatchObject({
      sleeveLength: "16/25",
      topLength: "27/35/22",
    });
    expect(MEASUREMENT_FIELD_SPECS.find(({ key }) => key === "sleeveLength")?.hint)
      .toContain("three-quarter length 16 / full length 25");
  });

  it("rejects proposals without any populated measurement", () => {
    expect(measurementProposalSchema.safeParse({
      contactId: "6e6a3553-b19d-4f21-b3fc-0c4daff1922e",
      captureMode: "virtual",
      chest: "n/a",
      waist: "  ",
    }).success).toBe(false);
  });

  it("does not let the agent label a proposal as a Notion import", () => {
    expect(measurementProposalSchema.safeParse({
      contactId: "6e6a3553-b19d-4f21-b3fc-0c4daff1922e",
      captureMode: "notion_import",
      chest: "42",
    }).success).toBe(false);
  });
});
