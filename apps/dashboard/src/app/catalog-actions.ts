"use server";

import {
  createCatalogItem,
  getWorkspaceCatalogEnquiries,
  updateCatalogItem,
  type CatalogItemInput,
  type CatalogItemRecord,
} from "@luna/database";
import { z } from "zod";
import { requireCurrentWorkspace } from "@/lib/workspace-auth";
import { isBespokeCatalog } from "@/lib/workspace-options";

export type CatalogActionResult =
  | { ok: true; item: CatalogItemRecord }
  | { ok: false; error: string };

const availabilitySchema = z.enum(["in_stock", "low_stock", "out_of_stock", "made_to_order"]);

const priceToMinor = (price: string): number | null => {
  const trimmed = price.trim();
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(trimmed)) return null;
  return Math.round(Number.parseFloat(trimmed) * 100);
};

const minorPriceSchema = z
  .string()
  .refine((price) => priceToMinor(price) !== null, "Enter a price such as 128 or 128.50");

const variantSchema = z.object({
  name: z.string().trim().min(1, "Each variant needs a name").max(80),
  price: minorPriceSchema.nullable().optional(),
  availability: availabilitySchema.nullable().optional(),
});

const catalogItemPayload = z.object({
  kind: z.enum(["product", "service"]),
  name: z.string().trim().min(1, "Name is required").max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  sku: z.string().trim().max(60).nullable().optional(),
  price: minorPriceSchema,
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/, "Currency must be a three-letter code"),
  availability: availabilitySchema.nullable().optional(),
  status: z.enum(["active", "hidden", "archived"]),
  durationMinutes: z.number().int().positive().max(24 * 60).nullable().optional(),
  variants: z
    .array(variantSchema)
    .max(100)
    .refine((variants) => {
      const names = variants.map((variant) => variant.name.toLocaleLowerCase());
      return new Set(names).size === names.length;
    }, "Variant names must be different from each other"),
});

function toCatalogItemInput(payload: z.infer<typeof catalogItemPayload>, bespoke: boolean): CatalogItemInput {
  return {
    kind: payload.kind,
    name: payload.name,
    description: payload.description ?? null,
    sku: payload.sku ?? null,
    priceMinor: priceToMinor(payload.price) ?? 0,
    currency: payload.currency.toUpperCase(),
    availability: payload.kind === "service" ? null : bespoke ? "made_to_order" : payload.availability ?? null,
    status: payload.status,
    durationMinutes: payload.durationMinutes ?? null,
    variants: payload.variants.map((variant) => ({
      name: variant.name,
      priceMinor: variant.price ? priceToMinor(variant.price) : null,
      availability: variant.availability ?? null,
    })),
  };
}

function errorMessageFor(error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error);
  if (detail.includes("23505")) return "Variant names must be different from each other.";
  if (detail.includes("Catalog item not found")) return "This catalog item no longer exists.";
  return "Could not save the catalog item. Try again.";
}

export async function createCatalogItemAction(input: unknown): Promise<CatalogActionResult> {
  const parsed = catalogItemPayload.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the highlighted fields." };
  }

  try {
    const { workspace } = await requireCurrentWorkspace();
    const item = await createCatalogItem(workspace.workspaceId, toCatalogItemInput(parsed.data, isBespokeCatalog(workspace.industry, workspace.name)));
    return { ok: true, item };
  } catch (error) {
    return { ok: false, error: errorMessageFor(error) };
  }
}

export async function updateCatalogItemAction(itemId: unknown, input: unknown): Promise<CatalogActionResult> {
  const parsedItemId = z.string().uuid().safeParse(itemId);
  if (!parsedItemId.success) return { ok: false, error: "This catalog item no longer exists." };

  const parsed = catalogItemPayload.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the highlighted fields." };
  }

  try {
    const { workspace } = await requireCurrentWorkspace();
    const item = await updateCatalogItem(workspace.workspaceId, parsedItemId.data, toCatalogItemInput(parsed.data, isBespokeCatalog(workspace.industry, workspace.name)));
    return { ok: true, item };
  } catch (error) {
    return { ok: false, error: errorMessageFor(error) };
  }
}

export async function getCatalogEnquiriesAction(itemId: unknown) {
  const parsedItemId = z.string().uuid().safeParse(itemId);
  if (!parsedItemId.success) return null;

  const { workspace } = await requireCurrentWorkspace();
  return getWorkspaceCatalogEnquiries(workspace.workspaceId, parsedItemId.data);
}
