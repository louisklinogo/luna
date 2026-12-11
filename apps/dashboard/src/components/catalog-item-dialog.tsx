"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RiAddLine, RiDeleteBinLine, RiSaveLine } from "@remixicon/react";
import type {
  CatalogAvailabilityValue,
  CatalogItemKindValue,
  CatalogItemRecord,
  CatalogItemStatusValue,
} from "@luna/database";
import {
  createCatalogItemAction,
  updateCatalogItemAction,
  type CatalogActionResult,
} from "@/app/catalog-actions";
import { Button } from "@/components/workspace-button";
import { Input, Textarea, Select, SelectItem } from "@/components/workspace-fields";
import { FilterGroup, FilterOption } from "@/components/workspace-controls";
import { Sheet, SheetBody, SheetFooter, SheetHeader, SheetOverlay } from "@/components/sheet";

const CURRENCIES = ["GHS", "USD", "EUR", "GBP", "NGN", "KES", "ZAR"] as const;

const AVAILABILITY_OPTIONS: { id: CatalogAvailabilityValue; label: string }[] = [
  { id: "in_stock", label: "In stock" },
  { id: "low_stock", label: "Low stock" },
  { id: "out_of_stock", label: "Out of stock" },
  { id: "made_to_order", label: "Made to order" },
];

const STATUS_OPTIONS: { id: CatalogItemStatusValue; label: string }[] = [
  { id: "active", label: "Active" },
  { id: "hidden", label: "Hidden" },
  { id: "archived", label: "Archived" },
];

const UNSET = "unset";

type VariantDraft = {
  key: string;
  name: string;
  price: string;
  availability: string;
};

function minorToPrice(minor: number): string {
  return (minor / 100).toFixed(2);
}

function initialDrafts(item: CatalogItemRecord | null): VariantDraft[] {
  if (!item) return [];
  return item.variants.map((variant, index) => ({
    key: `${variant.id}-${index}`,
    name: variant.name,
    price: variant.priceMinor === null ? "" : minorToPrice(variant.priceMinor),
    availability: variant.availability ?? UNSET,
  }));
}

let draftSequence = 0;
function nextDraft(): VariantDraft {
  draftSequence += 1;
  return { key: `draft-${draftSequence}`, name: "", price: "", availability: UNSET };
}

export function CatalogItemDialog({
  item,
  bespoke = false,
  onClose,
  onSaved,
}: {
  item: CatalogItemRecord | null;
  bespoke?: boolean;
  onClose: () => void;
  onSaved: (item: CatalogItemRecord) => void;
}) {
  const router = useRouter();
  const isEditing = item !== null;
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [kind, setKind] = useState<CatalogItemKindValue>(item?.kind ?? "product");
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [price, setPrice] = useState(item ? minorToPrice(item.priceMinor) : "");
  const [currency, setCurrency] = useState(item?.currency ?? "GHS");
  const [sku, setSku] = useState(item?.sku ?? "");
  const [availability, setAvailability] = useState<string>(item?.availability ?? UNSET);
  const [duration, setDuration] = useState(item?.durationMinutes === null || item?.durationMinutes === undefined ? "" : String(item.durationMinutes));
  const [status, setStatus] = useState<CatalogItemStatusValue>(item?.status ?? "active");
  const [variants, setVariants] = useState<VariantDraft[]>(() => initialDrafts(item));

  function updateDraft(key: string, patch: Partial<VariantDraft>) {
    setVariants((current) => current.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = {
      kind,
      name: name.trim(),
      description: description.trim() || null,
      sku: sku.trim() || null,
      price: price.trim(),
      currency,
      availability: bespoke && kind === "product" ? "made_to_order" : availability === UNSET ? null : availability,
      status,
      durationMinutes: duration.trim() === "" ? null : Number(duration.trim()),
      variants: variants
        .filter((draft) => draft.name.trim() !== "")
        .map((draft) => ({
          name: draft.name.trim(),
          price: draft.price.trim() === "" ? null : draft.price.trim(),
          availability: draft.availability === UNSET ? null : draft.availability,
        })),
    };

    startTransition(async () => {
      const result: CatalogActionResult = isEditing
        ? await updateCatalogItemAction(item.id, payload)
        : await createCatalogItemAction(payload);
      if (result.ok) {
        setError(null);
        onSaved(result.item);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  const dialogLabel = isEditing ? "Edit catalog item" : "New catalog item";

  return (
    <SheetOverlay onClose={onClose}>
      <Sheet label={dialogLabel}>
        <SheetHeader
          title={dialogLabel}
          onClose={onClose}
          closeLabel="Close catalog item dialog"
        />

        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <SheetBody>
            <div className="flex flex-col gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <span className="mb-1.5 block text-sm font-medium text-foreground">Type</span>
                <FilterGroup
                  aria-label="Catalog item type"
                  selectedKeys={new Set([kind])}
                  onSelectionChange={(keys) => {
                    const next = [...keys][0];
                    if (next === "product" || next === "service") setKind(next);
                  }}
                  className="w-fit"
                >
                  <FilterOption id="product">{bespoke ? "Garment" : "Product"}</FilterOption>
                  <FilterOption id="service">Service</FilterOption>
                </FilterGroup>
              </div>

              <Input
                label="Name"
                placeholder={kind === "service" ? "For example, Bespoke fitting & consultation" : "For example, Two-piece bespoke suit"}
                value={name}
                onChange={setName}
                isRequired
              />
              <Input
                label={bespoke && kind === "product" ? "Base price" : "Price"}
                placeholder="3500 or 3500.00"
                inputDir="ltr"
                value={price}
                onChange={setPrice}
                isRequired
              />
              <div>
                <span className="mb-1.5 block text-sm font-medium text-foreground">Currency</span>
                <Select
                  aria-label="Currency"
                  selectedKey={currency}
                  onSelectionChange={(key) => setCurrency(String(key))}
                >
                  {CURRENCIES.map((code) => (
                    <SelectItem key={code} id={code} textValue={code}>
                      {code}
                    </SelectItem>
                  ))}
                </Select>
              </div>

              {kind === "product" ? (
                <>
                  <Input
                    label="Reference"
                    placeholder="CMK-204"
                    inputDir="ltr"
                    value={sku}
                    onChange={setSku}
                  />
                  {!bespoke && <div>
                    <span className="mb-1.5 block text-sm font-medium text-foreground">Availability</span>
                    <Select
                      aria-label="Availability"
                      selectedKey={availability}
                      onSelectionChange={(key) => setAvailability(String(key))}
                    >
                      <SelectItem id={UNSET} textValue="Not set">Not set</SelectItem>
                      {AVAILABILITY_OPTIONS.map((option) => (
                        <SelectItem key={option.id} id={option.id} textValue={option.label}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </Select>
                  </div>}
                </>
              ) : (
                <Input
                  label="Duration (minutes)"
                  placeholder="45"
                  inputDir="ltr"
                  type="number"
                  value={duration}
                  onChange={setDuration}
                />
              )}

              {isEditing && (
                <div>
                  <span className="mb-1.5 block text-sm font-medium text-foreground">Status</span>
                  <Select
                    aria-label="Status"
                    selectedKey={status}
                    onSelectionChange={(key) => {
                      const next = String(key);
                      if (next === "active" || next === "hidden" || next === "archived") setStatus(next);
                    }}
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <SelectItem key={option.id} id={option.id} textValue={option.label}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </Select>
                </div>
              )}

              <div className="sm:col-span-2">
                <Textarea
                  label="Description"
                  placeholder={bespoke ? "Fabric options, construction details, or what’s included." : "Details a customer might ask about: fabric, care, what is included."}
                  rows={3}
                  maxLength={2000}
                  value={description}
                  onChange={setDescription}
                />
              </div>
            </div>

            {!bespoke && <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-medium text-foreground">Variants</h3>
                  <p className="text-xs text-muted-foreground">
                    Sizes or styles. Leave the price empty to use the item price.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="small"
                  leadingIcon={RiAddLine}
                  onClick={() => setVariants((current) => [...current, nextDraft()])}
                >
                  Add variant
                </Button>
              </div>

              {variants.map((draft) => (
                <div key={draft.key} className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <Input
                    label="Variant"
                    placeholder="Size M"
                    inputDir="ltr"
                    value={draft.name}
                    onChange={(value) => updateDraft(draft.key, { name: value })}
                    fieldClassName="min-w-0 flex-1"
                  />
                  <Input
                    label="Price override"
                    placeholder="Optional"
                    inputDir="ltr"
                    value={draft.price}
                    onChange={(value) => updateDraft(draft.key, { price: value })}
                    fieldClassName="min-w-0 sm:w-[130px]"
                  />
                  <div className="min-w-0 sm:w-[170px]">
                    <span className="mb-1.5 block text-sm font-medium text-foreground">Availability</span>
                    <Select
                      aria-label="Variant availability"
                      selectedKey={draft.availability}
                      onSelectionChange={(key) => updateDraft(draft.key, { availability: String(key) })}
                    >
                      <SelectItem id={UNSET} textValue="Not set">Not set</SelectItem>
                      {AVAILABILITY_OPTIONS.map((option) => (
                        <SelectItem key={option.id} id={option.id} textValue={option.label}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </Select>
                  </div>
                  <Button
                    variant="ghost"
                    iconOnly
                    leadingIcon={RiDeleteBinLine}
                    aria-label={`Remove variant ${draft.name || ""}`.trim()}
                    onClick={() => setVariants((current) => current.filter((entry) => entry.key !== draft.key))}
                  />
                </div>
              ))}
            </section>}

            {error && (
              <p className="text-xs text-destructive" role="alert">
                {error}
              </p>
            )}
            </div>
          </SheetBody>

          <SheetFooter>
            <Button variant="secondary" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" leadingIcon={RiSaveLine} disabled={isPending}>
              {isPending ? "Saving…" : "Save item"}
            </Button>
          </SheetFooter>
        </form>
      </Sheet>
    </SheetOverlay>
  );
}
