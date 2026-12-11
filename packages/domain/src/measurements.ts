import { z } from "zod";

export type MeasurementGroup = "top" | "trousers";

export type MeasurementFieldKey =
  | "neck"
  | "shoulder"
  | "chest"
  | "bicepRound"
  | "sleeveLength"
  | "stomach"
  | "topLength"
  | "cuff"
  | "waist"
  | "hip"
  | "lap"
  | "calf"
  | "trouserLength"
  | "ankleRound";

export interface MeasurementFieldSpec {
  key: MeasurementFieldKey;
  label: string;
  code: string | null;
  notionHeader: string;
  group: MeasurementGroup;
  allowsSlashNotation?: boolean;
  hint?: string;
}

export const MEASUREMENT_FIELD_SPECS: readonly MeasurementFieldSpec[] = [
  // Upper Body (Top) — exact Notion Measurements Vault order
  { key: "neck", label: "Neck", code: "NK", notionHeader: "Neck (NK)", group: "top", hint: "Collar circumference" },
  { key: "shoulder", label: "Shoulder", code: "SH", notionHeader: "Shoulder (SH)", group: "top", hint: "Shoulder seam to seam" },
  { key: "chest", label: "Chest", code: "CH", notionHeader: "Chest (CH)", group: "top", hint: "Full chest circumference" },
  { key: "bicepRound", label: "Bicep Round", code: "RD", notionHeader: "Bicep Round (RD)", group: "top", hint: "Upper arm circumference" },
  {
    key: "sleeveLength",
    label: "Sleeve Length",
    code: "SL",
    notionHeader: "Sleeve Length (SL)",
    group: "top",
    allowsSlashNotation: true,
    hint: "Cimantikos slash notation e.g. 16/25 means three-quarter length 16 / full length 25; preserve as text, not a fraction",
  },
  { key: "stomach", label: "Stomach", code: "ST", notionHeader: "Stomach (ST)", group: "top", hint: "Midsection circumference" },
  {
    key: "topLength",
    label: "Top Length",
    code: "LT",
    notionHeader: "Top Length (LT)",
    group: "top",
    allowsSlashNotation: true,
    hint: "Preserve Cimantikos slash notation exactly as recorded e.g. 27/35/22; do not calculate it as a fraction",
  },
  { key: "cuff", label: "Cuff", code: null, notionHeader: "Cuff", group: "top", hint: "Wrist cuff circumference" },
  // Lower Body (Trousers)
  { key: "waist", label: "Waist", code: "WT", notionHeader: "Waist (WT)", group: "trousers", hint: "Trouser waistband" },
  { key: "hip", label: "Hip", code: "HP", notionHeader: "Hip (HP)", group: "trousers", hint: "Seat circumference" },
  { key: "lap", label: "Lap", code: "LP", notionHeader: "Lap (LP)", group: "trousers", hint: "Upper thigh circumference" },
  { key: "calf", label: "Calf", code: "CF", notionHeader: "Calf (CF)", group: "trousers", hint: "Calf circumference" },
  { key: "trouserLength", label: "Trouser Length", code: "LT", notionHeader: "Trouser Length (LT)", group: "trousers", hint: "Outseam waist to hem" },
  { key: "ankleRound", label: "Ankle Round", code: "RD", notionHeader: "Ankle Round (RD)", group: "trousers", hint: "Trouser hem opening" },
] as const;

export type MeasurementValues = Partial<Record<MeasurementFieldKey, string | null>>;

export const measurementCreateActionKind = "measurement.create" as const;

const measurementProposalValueSchema = z.string().trim().max(40).nullable().optional();

export const measurementProposalSchema = z.object({
  contactId: z.string().uuid(),
  captureMode: z.enum(["in_person", "virtual"]),
  dateTaken: z.string().datetime({ offset: true }).nullable().optional(),
  neck: measurementProposalValueSchema,
  shoulder: measurementProposalValueSchema,
  chest: measurementProposalValueSchema,
  bicepRound: measurementProposalValueSchema,
  sleeveLength: measurementProposalValueSchema,
  stomach: measurementProposalValueSchema,
  topLength: measurementProposalValueSchema,
  cuff: measurementProposalValueSchema,
  waist: measurementProposalValueSchema,
  hip: measurementProposalValueSchema,
  lap: measurementProposalValueSchema,
  calf: measurementProposalValueSchema,
  trouserLength: measurementProposalValueSchema,
  ankleRound: measurementProposalValueSchema,
  notes: z.string().trim().max(2000).nullable().optional(),
}).superRefine((proposal, context) => {
  if (countPopulatedMeasurements(proposal) === 0) {
    context.addIssue({ code: "custom", message: "Add at least one measurement" });
  }
});

export type MeasurementProposalInput = z.input<typeof measurementProposalSchema>;
export type MeasurementProposal = z.output<typeof measurementProposalSchema>;

export interface MeasurementDiffEntry {
  key: MeasurementFieldKey;
  label: string;
  code: string | null;
  previous: string | null;
  current: string | null;
}

const EMPTY_SENTINELS = new Set(["", "empty", "null", "n/a", "na", "none", "-", "—"]);

export function normalizeMeasurementValue(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (EMPTY_SENTINELS.has(text.toLocaleLowerCase())) return null;
  // Allow numbers, decimals, fractions (e.g. "32 1/2"), and multi-garment slash notation (e.g. "27/35/22")
  const cleaned = text.replace(/\s+/g, " ");
  if (cleaned.length > 40) return cleaned.slice(0, 40);
  return cleaned;
}

export function normalizeMeasurementValues(input: Record<string, unknown>): Record<MeasurementFieldKey, string | null> {
  const result = {} as Record<MeasurementFieldKey, string | null>;
  for (const spec of MEASUREMENT_FIELD_SPECS) {
    result[spec.key] = normalizeMeasurementValue(input[spec.key]);
  }
  return result;
}

export function countPopulatedMeasurements(values: MeasurementValues): number {
  let count = 0;
  for (const spec of MEASUREMENT_FIELD_SPECS) {
    if (normalizeMeasurementValue(values[spec.key]) !== null) count += 1;
  }
  return count;
}

export function diffMeasurements(
  previous: MeasurementValues | null | undefined,
  current: MeasurementValues,
): MeasurementDiffEntry[] {
  const changes: MeasurementDiffEntry[] = [];
  for (const spec of MEASUREMENT_FIELD_SPECS) {
    const prevVal = previous ? normalizeMeasurementValue(previous[spec.key]) : null;
    const currVal = normalizeMeasurementValue(current[spec.key]);
    if (prevVal !== currVal) {
      changes.push({
        key: spec.key,
        label: spec.label,
        code: spec.code,
        previous: prevVal,
        current: currVal,
      });
    }
  }
  return changes;
}

export interface ParsedNotionMeasurementRow {
  clientName: string;
  dateTaken: Date | null;
  values: Record<MeasurementFieldKey, string | null>;
  notes: string | null;
}

const HEADER_ALIASES: Record<string, MeasurementFieldKey> = {
  "neck (nk)": "neck",
  neck: "neck",
  nk: "neck",
  "shoulder (sh)": "shoulder",
  shoulder: "shoulder",
  sh: "shoulder",
  "chest (ch)": "chest",
  chest: "chest",
  ch: "chest",
  "bicep round (rd)": "bicepRound",
  "bicep round": "bicepRound",
  bicep: "bicepRound",
  "sleeve length (sl)": "sleeveLength",
  "sleeve length": "sleeveLength",
  sleeve: "sleeveLength",
  sl: "sleeveLength",
  "stomach (st)": "stomach",
  stomach: "stomach",
  st: "stomach",
  "top length (lt)": "topLength",
  "top length": "topLength",
  cuff: "cuff",
  "waist (wt)": "waist",
  waist: "waist",
  wt: "waist",
  "hip (hp)": "hip",
  hip: "hip",
  hp: "hip",
  "lap (lp)": "lap",
  lap: "lap",
  thigh: "lap",
  lp: "lap",
  "calf (cf)": "calf",
  calf: "calf",
  cf: "calf",
  "trouser length (lt)": "trouserLength",
  "trouser length": "trouserLength",
  "ankle round (rd)": "ankleRound",
  "ankle round": "ankleRound",
  ankle: "ankleRound",
};

export function parseNotionMeasurementRow(row: Record<string, string>): ParsedNotionMeasurementRow | null {
  const normalizedEntries = new Map<string, string>();
  for (const [key, value] of Object.entries(row)) {
    const cleanKey = key.replace(/^\uFEFF/, "").trim().toLocaleLowerCase();
    normalizedEntries.set(cleanKey, value ?? "");
  }

  const rawName =
    normalizedEntries.get("client") ||
    normalizedEntries.get("name") ||
    normalizedEntries.get("customer") ||
    "";
  const clientName = rawName.trim();
  if (!clientName) return null;

  const values = {} as Record<MeasurementFieldKey, string | null>;
  for (const spec of MEASUREMENT_FIELD_SPECS) values[spec.key] = null;

  for (const [header, rawValue] of normalizedEntries.entries()) {
    const fieldKey = HEADER_ALIASES[header];
    if (fieldKey) {
      values[fieldKey] = normalizeMeasurementValue(rawValue);
    }
  }

  const rawDate = normalizedEntries.get("date taken") || normalizedEntries.get("last edited time") || "";
  let dateTaken: Date | null = null;
  if (rawDate.trim()) {
    const parsed = new Date(rawDate.trim());
    if (!Number.isNaN(parsed.getTime())) dateTaken = parsed;
  }

  const rawNotes = normalizedEntries.get("notes") || "";
  const cleanedNotes = rawNotes
    .replace(/\[ref:[^\]]+\]/gi, "")
    .trim();

  return {
    clientName,
    dateTaken,
    values,
    notes: cleanedNotes.length > 0 ? cleanedNotes : null,
  };
}
