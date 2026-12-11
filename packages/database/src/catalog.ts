import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getDatabase } from "./client.js";
import { catalogEnquiries, catalogItems, catalogVariants, contacts } from "./schema.js";

type Db = ReturnType<typeof getDatabase>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type CatalogDatabase = Db | Tx;

export type CatalogItemKindValue = "product" | "service";
export type CatalogAvailabilityValue = "in_stock" | "low_stock" | "out_of_stock" | "made_to_order";
export type CatalogItemStatusValue = "active" | "hidden" | "archived";

export interface CatalogVariantRecord {
  id: string;
  name: string;
  priceMinor: number | null;
  availability: CatalogAvailabilityValue | null;
  position: number;
}

export interface CatalogItemRecord {
  id: string;
  kind: CatalogItemKindValue;
  name: string;
  description: string | null;
  garmentCategory: string | null;
  fabricNotes: string | null;
  mediaKeys: string[];
  clientConsentApproved: boolean;
  sku: string | null;
  priceMinor: number;
  currency: string;
  availability: CatalogAvailabilityValue | null;
  status: CatalogItemStatusValue;
  durationMinutes: number | null;
  createdAt: string;
  updatedAt: string;
  variants: CatalogVariantRecord[];
  enquiryCount: number;
}

export interface CatalogVariantInput {
  name: string;
  priceMinor?: number | null;
  availability?: CatalogAvailabilityValue | null;
}

export interface CatalogItemInput {
  kind: CatalogItemKindValue;
  name: string;
  description?: string | null;
  garmentCategory?: string | null;
  fabricNotes?: string | null;
  mediaKeys?: string[];
  clientConsentApproved?: boolean;
  sku?: string | null;
  priceMinor: number;
  currency: string;
  availability?: CatalogAvailabilityValue | null;
  status: CatalogItemStatusValue;
  durationMinutes?: number | null;
  variants: CatalogVariantInput[];
}

export interface CatalogEnquiryRecord {
  id: string;
  itemId: string;
  variantName: string | null;
  contactId: string | null;
  contactName: string | null;
  conversationId: string | null;
  createdBy: string | null;
  createdAt: string;
}

async function loadCatalogItem(
  database: CatalogDatabase,
  workspaceId: string,
  itemId: string,
): Promise<CatalogItemRecord | null> {
  const [rows, variantRows, countRows] = await Promise.all([
    database
      .select({
        id: catalogItems.id,
        kind: catalogItems.kind,
        name: catalogItems.name,
        description: catalogItems.description,
        garmentCategory: catalogItems.garmentCategory,
        fabricNotes: catalogItems.fabricNotes,
        mediaKeys: catalogItems.mediaKeys,
        clientConsentApproved: catalogItems.clientConsentApproved,
        sku: catalogItems.sku,
        priceMinor: catalogItems.priceMinor,
        currency: catalogItems.currency,
        availability: catalogItems.availability,
        status: catalogItems.status,
        durationMinutes: catalogItems.durationMinutes,
        createdAt: catalogItems.createdAt,
        updatedAt: catalogItems.updatedAt,
      })
      .from(catalogItems)
      .where(and(eq(catalogItems.workspaceId, workspaceId), eq(catalogItems.id, itemId)))
      .limit(1),
    database
      .select({
        id: catalogVariants.id,
        name: catalogVariants.name,
        priceMinor: catalogVariants.priceMinor,
        availability: catalogVariants.availability,
        position: catalogVariants.position,
      })
      .from(catalogVariants)
      .where(and(eq(catalogVariants.workspaceId, workspaceId), eq(catalogVariants.itemId, itemId)))
      .orderBy(asc(catalogVariants.position), asc(catalogVariants.name)),
    database
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(catalogEnquiries)
      .where(and(eq(catalogEnquiries.workspaceId, workspaceId), eq(catalogEnquiries.itemId, itemId))),
  ]);

  const item = rows[0];
  if (!item) return null;

  return {
    ...item,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
    variants: variantRows,
    enquiryCount: countRows[0]?.count ?? 0,
  };
}

export async function getWorkspaceCatalogItems(workspaceId: string): Promise<CatalogItemRecord[]> {
  const database = getDatabase();
  const [rows, variantRows, countRows] = await Promise.all([
    database
      .select({
        id: catalogItems.id,
        kind: catalogItems.kind,
        name: catalogItems.name,
        description: catalogItems.description,
        garmentCategory: catalogItems.garmentCategory,
        fabricNotes: catalogItems.fabricNotes,
        mediaKeys: catalogItems.mediaKeys,
        clientConsentApproved: catalogItems.clientConsentApproved,
        sku: catalogItems.sku,
        priceMinor: catalogItems.priceMinor,
        currency: catalogItems.currency,
        availability: catalogItems.availability,
        status: catalogItems.status,
        durationMinutes: catalogItems.durationMinutes,
        createdAt: catalogItems.createdAt,
        updatedAt: catalogItems.updatedAt,
      })
      .from(catalogItems)
      .where(eq(catalogItems.workspaceId, workspaceId))
      .orderBy(asc(catalogItems.name), asc(catalogItems.id)),
    database
      .select({
        id: catalogVariants.id,
        itemId: catalogVariants.itemId,
        name: catalogVariants.name,
        priceMinor: catalogVariants.priceMinor,
        availability: catalogVariants.availability,
        position: catalogVariants.position,
      })
      .from(catalogVariants)
      .where(eq(catalogVariants.workspaceId, workspaceId))
      .orderBy(asc(catalogVariants.position), asc(catalogVariants.name)),
    database
      .select({ itemId: catalogEnquiries.itemId, count: sql<number>`count(*)`.mapWith(Number) })
      .from(catalogEnquiries)
      .where(eq(catalogEnquiries.workspaceId, workspaceId))
      .groupBy(catalogEnquiries.itemId),
  ]);

  const variantsByItem = new Map<string, CatalogVariantRecord[]>();
  for (const variant of variantRows) {
    const list = variantsByItem.get(variant.itemId) ?? [];
    list.push({
      id: variant.id,
      name: variant.name,
      priceMinor: variant.priceMinor,
      availability: variant.availability,
      position: variant.position,
    });
    variantsByItem.set(variant.itemId, list);
  }
  const countsByItem = new Map(countRows.map((row) => [row.itemId, row.count]));

  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    variants: variantsByItem.get(row.id) ?? [],
    enquiryCount: countsByItem.get(row.id) ?? 0,
  }));
}

export async function createCatalogItem(
  workspaceId: string,
  input: CatalogItemInput,
): Promise<CatalogItemRecord> {
  return getDatabase().transaction(async (tx) => {
    const [item] = await tx
      .insert(catalogItems)
      .values({
        workspaceId,
        kind: input.kind,
        name: input.name,
        description: input.description ?? null,
        garmentCategory: input.garmentCategory ?? null,
        fabricNotes: input.fabricNotes ?? null,
        mediaKeys: input.mediaKeys ?? [],
        clientConsentApproved: input.clientConsentApproved ?? false,
        sku: input.sku ?? null,
        priceMinor: input.priceMinor,
        currency: input.currency,
        availability: input.availability ?? null,
        status: input.status,
        durationMinutes: input.durationMinutes ?? null,
      })
      .returning({ id: catalogItems.id });
    if (!item) throw new Error("Could not create the catalog item");

    if (input.variants.length > 0) {
      await tx.insert(catalogVariants).values(input.variants.map((variant, position) => ({
        workspaceId,
        itemId: item.id,
        name: variant.name,
        priceMinor: variant.priceMinor ?? null,
        availability: variant.availability ?? null,
        position,
      })));
    }

    const record = await loadCatalogItem(tx, workspaceId, item.id);
    if (!record) throw new Error("Could not read the created catalog item");
    return record;
  });
}

export async function updateCatalogItem(
  workspaceId: string,
  itemId: string,
  input: CatalogItemInput,
): Promise<CatalogItemRecord> {
  return getDatabase().transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(and(eq(catalogItems.workspaceId, workspaceId), eq(catalogItems.id, itemId)))
      .limit(1);
    if (!existing) throw new Error("Catalog item not found");

    await tx
      .update(catalogItems)
      .set({
        kind: input.kind,
        name: input.name,
        description: input.description ?? null,
        garmentCategory: input.garmentCategory ?? null,
        fabricNotes: input.fabricNotes ?? null,
        mediaKeys: input.mediaKeys ?? [],
        clientConsentApproved: input.clientConsentApproved ?? false,
        sku: input.sku ?? null,
        priceMinor: input.priceMinor,
        currency: input.currency,
        availability: input.availability ?? null,
        status: input.status,
        durationMinutes: input.durationMinutes ?? null,
        updatedAt: new Date(),
      })
      .where(and(eq(catalogItems.workspaceId, workspaceId), eq(catalogItems.id, itemId)));

    await tx
      .delete(catalogVariants)
      .where(and(eq(catalogVariants.workspaceId, workspaceId), eq(catalogVariants.itemId, itemId)));
    if (input.variants.length > 0) {
      await tx.insert(catalogVariants).values(input.variants.map((variant, position) => ({
        workspaceId,
        itemId,
        name: variant.name,
        priceMinor: variant.priceMinor ?? null,
        availability: variant.availability ?? null,
        position,
      })));
    }

    const record = await loadCatalogItem(tx, workspaceId, itemId);
    if (!record) throw new Error("Could not read the updated catalog item");
    return record;
  });
}

export async function recordCatalogEnquiry(
  workspaceId: string,
  input: {
    itemId: string;
    variantId?: string | null;
    contactId?: string | null;
    conversationId?: string | null;
    createdBy?: string | null;
  },
): Promise<void> {
  await getDatabase()
    .insert(catalogEnquiries)
    .values({
      workspaceId,
      itemId: input.itemId,
      variantId: input.variantId ?? null,
      contactId: input.contactId ?? null,
      conversationId: input.conversationId ?? null,
      createdBy: input.createdBy ?? null,
    })
    .onConflictDoNothing();
}

export async function getWorkspaceCatalogEnquiries(
  workspaceId: string,
  itemId: string,
): Promise<CatalogEnquiryRecord[]> {
  const rows = await getDatabase()
    .select({
      id: catalogEnquiries.id,
      itemId: catalogEnquiries.itemId,
      variantName: catalogVariants.name,
      contactId: catalogEnquiries.contactId,
      contactName: contacts.displayName,
      conversationId: catalogEnquiries.conversationId,
      createdBy: catalogEnquiries.createdBy,
      createdAt: catalogEnquiries.createdAt,
    })
    .from(catalogEnquiries)
    .leftJoin(catalogVariants, and(
      eq(catalogVariants.workspaceId, catalogEnquiries.workspaceId),
      eq(catalogVariants.id, catalogEnquiries.variantId),
    ))
    .leftJoin(contacts, and(
      eq(contacts.workspaceId, catalogEnquiries.workspaceId),
      eq(contacts.id, catalogEnquiries.contactId),
    ))
    .where(and(
      eq(catalogEnquiries.workspaceId, workspaceId),
      eq(catalogEnquiries.itemId, itemId),
    ))
    .orderBy(desc(catalogEnquiries.createdAt), desc(catalogEnquiries.id))
    .limit(200);

  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
}
