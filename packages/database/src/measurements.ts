import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { measurementCreateActionKind, measurementProposalSchema } from "@luna/domain";
import { getDatabase } from "./client.js";
import { clientMeasurements, contacts, pendingActions, workspaceMembers } from "./schema.js";

export type MeasurementCaptureModeValue = "in_person" | "virtual" | "notion_import";

export interface ClientMeasurementRecord {
  id: string;
  workspaceId: string;
  contactId: string;
  contactName: string;
  contactPhone: string | null;
  version: number;
  dateTaken: string;
  captureMode: MeasurementCaptureModeValue;
  neck: string | null;
  shoulder: string | null;
  chest: string | null;
  bicepRound: string | null;
  sleeveLength: string | null;
  stomach: string | null;
  topLength: string | null;
  cuff: string | null;
  waist: string | null;
  hip: string | null;
  lap: string | null;
  calf: string | null;
  trouserLength: string | null;
  ankleRound: string | null;
  notes: string | null;
  measurementFileKey: string | null;
  notionPageId: string | null;
  measuredBy: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClientMeasurementInput {
  contactId: string;
  dateTaken?: Date | string | null;
  captureMode?: MeasurementCaptureModeValue;
  neck?: string | null;
  shoulder?: string | null;
  chest?: string | null;
  bicepRound?: string | null;
  sleeveLength?: string | null;
  stomach?: string | null;
  topLength?: string | null;
  cuff?: string | null;
  waist?: string | null;
  hip?: string | null;
  lap?: string | null;
  calf?: string | null;
  trouserLength?: string | null;
  ankleRound?: string | null;
  notes?: string | null;
  measurementFileKey?: string | null;
  notionPageId?: string | null;
  measuredBy?: string | null;
  verifiedBy?: string | null;
}

export interface NotionMeasurementImportEntry {
  clientName: string;
  dateTaken?: Date | string | null;
  neck?: string | null;
  shoulder?: string | null;
  chest?: string | null;
  bicepRound?: string | null;
  sleeveLength?: string | null;
  stomach?: string | null;
  topLength?: string | null;
  cuff?: string | null;
  waist?: string | null;
  hip?: string | null;
  lap?: string | null;
  calf?: string | null;
  trouserLength?: string | null;
  ankleRound?: string | null;
  notes?: string | null;
  notionPageId?: string | null;
}

export type ConfirmMeasurementProposalResult =
  | { status: "confirmed" | "already_confirmed"; measurementId: string }
  | { status: "expired" | "already_resolved" | "not_found" | "unsupported" | "contact_not_found" };

function cleanMeasurementText(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  if (!trimmed || ["empty", "null", "n/a", "na", "none", "-", "—"].includes(trimmed.toLocaleLowerCase())) {
    return null;
  }
  return trimmed.slice(0, 40);
}

function parseDateOrNow(value: Date | string | null | undefined): Date {
  if (!value) return new Date();
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? new Date() : value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function clientMeasurementInsertValues(
  workspaceId: string,
  input: ClientMeasurementInput,
  version: number,
  now: Date,
) {
  return {
    workspaceId,
    contactId: input.contactId,
    version,
    dateTaken: parseDateOrNow(input.dateTaken),
    captureMode: input.captureMode ?? "in_person",
    neck: cleanMeasurementText(input.neck),
    shoulder: cleanMeasurementText(input.shoulder),
    chest: cleanMeasurementText(input.chest),
    bicepRound: cleanMeasurementText(input.bicepRound),
    sleeveLength: cleanMeasurementText(input.sleeveLength),
    stomach: cleanMeasurementText(input.stomach),
    topLength: cleanMeasurementText(input.topLength),
    cuff: cleanMeasurementText(input.cuff),
    waist: cleanMeasurementText(input.waist),
    hip: cleanMeasurementText(input.hip),
    lap: cleanMeasurementText(input.lap),
    calf: cleanMeasurementText(input.calf),
    trouserLength: cleanMeasurementText(input.trouserLength),
    ankleRound: cleanMeasurementText(input.ankleRound),
    notes: input.notes?.trim() || null,
    measurementFileKey: input.measurementFileKey ?? null,
    notionPageId: input.notionPageId ?? null,
    measuredBy: input.measuredBy ?? null,
    verifiedBy: input.verifiedBy ?? null,
    verifiedAt: input.verifiedBy ? now : null,
    createdAt: now,
    updatedAt: now,
  };
}

export async function listWorkspaceMeasurements(
  workspaceId: string,
  options?: { contactId?: string; measurementId?: string; limit?: number },
): Promise<ClientMeasurementRecord[]> {
  const conditions = [eq(clientMeasurements.workspaceId, workspaceId)];
  if (options?.contactId) {
    conditions.push(eq(clientMeasurements.contactId, options.contactId));
  }
  if (options?.measurementId) {
    conditions.push(eq(clientMeasurements.id, options.measurementId));
  }

  const rows = await getDatabase()
    .select({
      id: clientMeasurements.id,
      workspaceId: clientMeasurements.workspaceId,
      contactId: clientMeasurements.contactId,
      contactFullName: contacts.fullName,
      contactDisplayName: contacts.displayName,
      contactPhone: contacts.phone,
      version: clientMeasurements.version,
      dateTaken: clientMeasurements.dateTaken,
      captureMode: clientMeasurements.captureMode,
      neck: clientMeasurements.neck,
      shoulder: clientMeasurements.shoulder,
      chest: clientMeasurements.chest,
      bicepRound: clientMeasurements.bicepRound,
      sleeveLength: clientMeasurements.sleeveLength,
      stomach: clientMeasurements.stomach,
      topLength: clientMeasurements.topLength,
      cuff: clientMeasurements.cuff,
      waist: clientMeasurements.waist,
      hip: clientMeasurements.hip,
      lap: clientMeasurements.lap,
      calf: clientMeasurements.calf,
      trouserLength: clientMeasurements.trouserLength,
      ankleRound: clientMeasurements.ankleRound,
      notes: clientMeasurements.notes,
      measurementFileKey: clientMeasurements.measurementFileKey,
      notionPageId: clientMeasurements.notionPageId,
      measuredBy: clientMeasurements.measuredBy,
      verifiedBy: clientMeasurements.verifiedBy,
      verifiedAt: clientMeasurements.verifiedAt,
      createdAt: clientMeasurements.createdAt,
      updatedAt: clientMeasurements.updatedAt,
    })
    .from(clientMeasurements)
    .innerJoin(
      contacts,
      and(eq(contacts.workspaceId, clientMeasurements.workspaceId), eq(contacts.id, clientMeasurements.contactId)),
    )
    .where(and(...conditions))
    .orderBy(desc(clientMeasurements.dateTaken), desc(clientMeasurements.version), desc(clientMeasurements.createdAt))
    .limit(options?.limit ?? 500);

  return rows.map((row) => ({
    id: row.id,
    workspaceId: row.workspaceId,
    contactId: row.contactId,
    contactName: row.contactFullName || row.contactDisplayName,
    contactPhone: row.contactPhone,
    version: row.version,
    dateTaken: row.dateTaken.toISOString(),
    captureMode: row.captureMode,
    neck: row.neck,
    shoulder: row.shoulder,
    chest: row.chest,
    bicepRound: row.bicepRound,
    sleeveLength: row.sleeveLength,
    stomach: row.stomach,
    topLength: row.topLength,
    cuff: row.cuff,
    waist: row.waist,
    hip: row.hip,
    lap: row.lap,
    calf: row.calf,
    trouserLength: row.trouserLength,
    ankleRound: row.ankleRound,
    notes: row.notes,
    measurementFileKey: row.measurementFileKey,
    notionPageId: row.notionPageId,
    measuredBy: row.measuredBy,
    verifiedBy: row.verifiedBy,
    verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function createClientMeasurement(
  workspaceId: string,
  input: ClientMeasurementInput,
): Promise<ClientMeasurementRecord> {
  return getDatabase().transaction(async (tx) => {
    const [contact] = await tx
      .select({
        id: contacts.id,
        fullName: contacts.fullName,
        displayName: contacts.displayName,
        phone: contacts.phone,
      })
      .from(contacts)
      .where(and(eq(contacts.workspaceId, workspaceId), eq(contacts.id, input.contactId)))
      .for("update")
      .limit(1);

    if (!contact) {
      throw new Error("Client contact not found in workspace");
    }

    const [versionRow] = await tx
      .select({ maxVersion: sql<number>`coalesce(max(${clientMeasurements.version}), 0)`.mapWith(Number) })
      .from(clientMeasurements)
      .where(and(eq(clientMeasurements.workspaceId, workspaceId), eq(clientMeasurements.contactId, input.contactId)));

    const nextVersion = (versionRow?.maxVersion ?? 0) + 1;
    const now = new Date();
    const dateTaken = parseDateOrNow(input.dateTaken);

    const [inserted] = await tx
      .insert(clientMeasurements)
      .values(clientMeasurementInsertValues(workspaceId, { ...input, dateTaken }, nextVersion, now))
      .returning();

    if (!inserted) {
      throw new Error("Failed to save client measurement");
    }

    return {
      id: inserted.id,
      workspaceId: inserted.workspaceId,
      contactId: inserted.contactId,
      contactName: contact.fullName || contact.displayName,
      contactPhone: contact.phone,
      version: inserted.version,
      dateTaken: inserted.dateTaken.toISOString(),
      captureMode: inserted.captureMode,
      neck: inserted.neck,
      shoulder: inserted.shoulder,
      chest: inserted.chest,
      bicepRound: inserted.bicepRound,
      sleeveLength: inserted.sleeveLength,
      stomach: inserted.stomach,
      topLength: inserted.topLength,
      cuff: inserted.cuff,
      waist: inserted.waist,
      hip: inserted.hip,
      lap: inserted.lap,
      calf: inserted.calf,
      trouserLength: inserted.trouserLength,
      ankleRound: inserted.ankleRound,
      notes: inserted.notes,
      measurementFileKey: inserted.measurementFileKey,
      notionPageId: inserted.notionPageId,
      measuredBy: inserted.measuredBy,
      verifiedBy: inserted.verifiedBy,
      verifiedAt: inserted.verifiedAt ? inserted.verifiedAt.toISOString() : null,
      createdAt: inserted.createdAt.toISOString(),
      updatedAt: inserted.updatedAt.toISOString(),
    };
  });
}

export async function confirmWorkspaceMeasurementProposal(
  workspaceId: string,
  actionId: string,
  memberId: string,
  measuredBy: string,
): Promise<ConfirmMeasurementProposalResult> {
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
    if (action.actionKind !== measurementCreateActionKind) return { status: "unsupported" };
    if (action.status === "confirmed" && action.resultRef) {
      return { status: "already_confirmed", measurementId: action.resultRef };
    }
    if (action.status !== "pending") return { status: "already_resolved" };

    const now = new Date();
    if (action.expiresAt <= now) {
      await tx
        .update(pendingActions)
        .set({ status: "expired", resolvedAt: now })
        .where(and(eq(pendingActions.workspaceId, workspaceId), eq(pendingActions.id, actionId)));
      return { status: "expired" };
    }

    const proposal = measurementProposalSchema.parse(action.payload);
    const [contact] = await tx
      .select({ id: contacts.id })
      .from(contacts)
      .where(and(eq(contacts.workspaceId, workspaceId), eq(contacts.id, proposal.contactId)))
      .for("update")
      .limit(1);
    if (!contact) return { status: "contact_not_found" };

    const [versionRow] = await tx
      .select({ maxVersion: sql<number>`coalesce(max(${clientMeasurements.version}), 0)`.mapWith(Number) })
      .from(clientMeasurements)
      .where(and(
        eq(clientMeasurements.workspaceId, workspaceId),
        eq(clientMeasurements.contactId, proposal.contactId),
      ));
    const [measurement] = await tx
      .insert(clientMeasurements)
      .values(clientMeasurementInsertValues(workspaceId, {
        ...proposal,
        measuredBy,
      }, (versionRow?.maxVersion ?? 0) + 1, now))
      .returning({ id: clientMeasurements.id });
    if (!measurement) throw new Error("Failed to create measurement from proposal");

    const [resolved] = await tx
      .update(pendingActions)
      .set({ status: "confirmed", resolvedByUserId: memberId, resolvedAt: now, resultRef: measurement.id })
      .where(and(
        eq(pendingActions.workspaceId, workspaceId),
        eq(pendingActions.id, actionId),
        eq(pendingActions.status, "pending"),
      ))
      .returning({ id: pendingActions.id });
    if (!resolved) throw new Error("Failed to resolve measurement proposal");

    return { status: "confirmed", measurementId: measurement.id };
  });
}

export async function verifyClientMeasurement(
  workspaceId: string,
  measurementId: string,
  verifiedBy: string,
): Promise<boolean> {
  const now = new Date();
  const updated = await getDatabase()
    .update(clientMeasurements)
    .set({ verifiedBy, verifiedAt: now, updatedAt: now })
    .where(and(eq(clientMeasurements.workspaceId, workspaceId), eq(clientMeasurements.id, measurementId)))
    .returning({ id: clientMeasurements.id });

  return updated.length > 0;
}

export async function importNotionMeasurementsBatch(
  workspaceId: string,
  entries: readonly NotionMeasurementImportEntry[],
  importedBy: string,
): Promise<{ importedCount: number; createdContactsCount: number }> {
  return getDatabase().transaction(async (tx) => {
    let importedCount = 0;
    let createdContactsCount = 0;

    for (const entry of entries) {
      const cleanName = entry.clientName.trim();
      if (!cleanName) continue;

      let [existingContact] = await tx
        .select({ id: contacts.id })
        .from(contacts)
        .where(
          and(
            eq(contacts.workspaceId, workspaceId),
            or(ilike(contacts.fullName, cleanName), ilike(contacts.displayName, cleanName)),
          ),
        )
        .for("update")
        .limit(1);

      if (!existingContact) {
        const [created] = await tx
          .insert(contacts)
          .values({
            workspaceId,
            displayName: cleanName,
            fullName: cleanName,
            labels: ["Notion Import", "Measurements Vault"],
          })
          .returning({ id: contacts.id });
        if (!created) continue;
        existingContact = created;
        createdContactsCount += 1;
      }

      const [versionRow] = await tx
        .select({ maxVersion: sql<number>`coalesce(max(${clientMeasurements.version}), 0)`.mapWith(Number) })
        .from(clientMeasurements)
        .where(and(eq(clientMeasurements.workspaceId, workspaceId), eq(clientMeasurements.contactId, existingContact.id)));

      const nextVersion = (versionRow?.maxVersion ?? 0) + 1;
      const now = new Date();

      await tx.insert(clientMeasurements).values({
        workspaceId,
        contactId: existingContact.id,
        version: nextVersion,
        dateTaken: parseDateOrNow(entry.dateTaken),
        captureMode: "notion_import",
        neck: cleanMeasurementText(entry.neck),
        shoulder: cleanMeasurementText(entry.shoulder),
        chest: cleanMeasurementText(entry.chest),
        bicepRound: cleanMeasurementText(entry.bicepRound),
        sleeveLength: cleanMeasurementText(entry.sleeveLength),
        stomach: cleanMeasurementText(entry.stomach),
        topLength: cleanMeasurementText(entry.topLength),
        cuff: cleanMeasurementText(entry.cuff),
        waist: cleanMeasurementText(entry.waist),
        hip: cleanMeasurementText(entry.hip),
        lap: cleanMeasurementText(entry.lap),
        calf: cleanMeasurementText(entry.calf),
        trouserLength: cleanMeasurementText(entry.trouserLength),
        ankleRound: cleanMeasurementText(entry.ankleRound),
        notes: entry.notes?.trim() || null,
        notionPageId: entry.notionPageId ?? null,
        measuredBy: importedBy,
        createdAt: now,
        updatedAt: now,
      });

      importedCount += 1;
    }

    return { importedCount, createdContactsCount };
  });
}
