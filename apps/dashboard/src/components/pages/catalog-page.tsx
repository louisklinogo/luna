"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { RiAddLine, RiMore2Fill, RiSearchLine } from "@remixicon/react";
import type {
  CatalogAvailabilityValue,
  CatalogItemRecord,
  CatalogItemStatusValue,
} from "@luna/database";
import { updateCatalogItemAction, type CatalogActionResult } from "@/app/catalog-actions";
import { CatalogEnquiryDialog } from "@/components/catalog-enquiry-dialog";
import { CatalogItemDialog } from "@/components/catalog-item-dialog";
import { CatalogStatusChip } from "@/components/catalog-status-chip";
import { WorkspaceDataTable } from "@/components/workspace-data-table";
import { StatusBadge, FilterGroup, FilterOption } from "@/components/workspace-controls";
import { Button } from "@/components/workspace-button";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuGroup,
} from "@/components/ui/dropdown-menu";
import { Button as MenuButton } from "@/components/ui/button";
import { InputBase, Select, SelectItem } from "@/components/workspace-fields";
import { PageHeader } from "@/components/page-header";

type KindFilter = "all" | "product" | "service";
type ViewFilter = "active" | "hidden" | "archived" | "all";
type AvailabilityFilter = "any" | CatalogAvailabilityValue;

function formatMoney(minor: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(minor / 100);
  } catch {
    return `${currency} ${(minor / 100).toFixed(2)}`;
  }
}

function priceLabel(item: CatalogItemRecord): string {
  const overrides = item.variants
    .map((variant) => variant.priceMinor)
    .filter((value): value is number => value !== null);
  const prices = [item.priceMinor, ...overrides];
  const hasRange = new Set(prices).size > 1;
  const minimum = Math.min(...prices);
  return `${hasRange ? "From " : ""}${formatMoney(minimum, item.currency)}`;
}

function statusPayload(item: CatalogItemRecord, status: CatalogItemStatusValue) {
  return {
    kind: item.kind,
    name: item.name,
    description: item.description,
    sku: item.sku,
    price: (item.priceMinor / 100).toFixed(2),
    currency: item.currency,
    availability: item.availability,
    status,
    durationMinutes: item.durationMinutes,
    variants: item.variants.map((variant) => ({
      name: variant.name,
      price: variant.priceMinor === null ? null : (variant.priceMinor / 100).toFixed(2),
      availability: variant.availability,
    })),
  };
}

export function CatalogPage({ items, bespoke = false }: { items: CatalogItemRecord[]; bespoke?: boolean }) {
  const router = useRouter();
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [viewFilter, setViewFilter] = useState<ViewFilter>("active");
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>("any");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<{ open: boolean; item: CatalogItemRecord | null }>({
    open: false,
    item: null,
  });
  const [enquiryItem, setEnquiryItem] = useState<CatalogItemRecord | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const visibleItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return items.filter((item) => {
      if (kindFilter !== "all" && item.kind !== kindFilter) return false;
      if (viewFilter !== "all" && item.status !== viewFilter) return false;
      if (!bespoke && availabilityFilter !== "any" && item.availability !== availabilityFilter) return false;
      if (!normalizedQuery) return true;
      const searchable = [
        item.name,
        item.sku ?? "",
        item.description ?? "",
        ...item.variants.map((variant) => variant.name),
      ]
        .join(" ")
        .toLocaleLowerCase();
      return searchable.includes(normalizedQuery);
    });
  }, [items, kindFilter, viewFilter, availabilityFilter, query, bespoke]);

  async function changeStatus(item: CatalogItemRecord, status: CatalogItemStatusValue) {
    setActionError(null);
    const result: CatalogActionResult = await updateCatalogItemAction(item.id, statusPayload(item, status));
    if (result.ok) {
      router.refresh();
    } else {
      setActionError(result.error);
    }
  }

  const columns: ColumnDef<CatalogItemRecord, unknown>[] = [
    {
      accessorFn: (item) => item.name,
      id: "item",
      header: bespoke ? "Garment or service" : "Product or service",
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setDialog({ open: true, item: row.original })}
          className="rounded text-start text-sm font-medium text-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {row.original.name}
        </button>
      ),
    },
    {
      accessorFn: (item) => item.sku ?? "",
      id: "sku",
      header: "Reference",
      cell: ({ row }) =>
        row.original.sku ? (
          <span dir="ltr" className="whitespace-nowrap text-sm text-muted-foreground">
            {row.original.sku}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      accessorFn: (item) => item.variants.map((variant) => variant.name).join(", "),
      id: "variants",
      header: "Variants",
      cell: ({ row }) => {
        const variants = row.original.variants;
        if (variants.length === 0) {
          return <span className="text-sm text-muted-foreground">—</span>;
        }
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            {variants.slice(0, 4).map((variant) => (
              <StatusBadge key={variant.id} variant="caption" color="neutral">
                {variant.name}
              </StatusBadge>
            ))}
            {variants.length > 4 && (
              <span className="text-xs text-muted-foreground">
                +{variants.length - 4}
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorFn: (item) => item.availability ?? "",
      id: "availability",
      header: "Availability",
      cell: ({ row }) => (
        <CatalogStatusChip
          kind={row.original.kind}
          status={row.original.status}
          availability={row.original.availability}
        />
      ),
    },
    {
      accessorFn: (item) => item.enquiryCount,
      id: "enquiries",
      header: "Enquiries",
      cell: ({ row }) =>
        row.original.enquiryCount > 0 ? (
          <button
            type="button"
            onClick={() => setEnquiryItem(row.original)}
            className="rounded text-sm font-medium text-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {row.original.enquiryCount}
          </button>
        ) : (
          <span className="text-sm text-muted-foreground">0</span>
        ),
    },
    {
      accessorFn: (item) => item.priceMinor,
      id: "price",
      header: "Price",
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-sm font-medium text-foreground">
          {priceLabel(row.original)}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<MenuButton variant="ghost" size="icon-sm" aria-label={`Actions for ${item.name}`} />}
            >
              <RiMore2Fill aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent aria-label={`Actions for ${item.name}`}><DropdownMenuGroup>
              <DropdownMenuItem onClick={() => setDialog({ open: true, item })}>Edit</DropdownMenuItem>
              {item.status === "archived" ? (
                <DropdownMenuItem onClick={() => changeStatus(item, "active")}>Restore</DropdownMenuItem>
              ) : (
                <>
                  <DropdownMenuItem
                    onClick={() => changeStatus(item, item.status === "active" ? "hidden" : "active")}
                  >
                    {item.status === "active" ? "Hide" : "Show"}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => changeStatus(item, "archived")}>Archive</DropdownMenuItem>
                </>
              )}
            </DropdownMenuGroup></DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  const toolbar = (
    <>
      <FilterGroup
        aria-label="Filter catalog by type"
        selectedKeys={new Set([kindFilter])}
        onSelectionChange={(keys) => {
          const next = [...keys][0];
          if (next === "all" || next === "product" || next === "service") setKindFilter(next);
        }}
        className="w-fit shrink-0"
      >
        <FilterOption id="all">All</FilterOption>
        <FilterOption id="product">Products</FilterOption>
        <FilterOption id="service">Services</FilterOption>
      </FilterGroup>

      <Select
        aria-label="Filter catalog by status"
        selectedKey={viewFilter}
        onSelectionChange={(key) => {
          const next = String(key);
          if (next === "active" || next === "hidden" || next === "archived" || next === "all") {
            setViewFilter(next);
          }
        }}
        className="w-fit shrink-0"
      >
        <SelectItem id="active" textValue="Active">Active</SelectItem>
        <SelectItem id="hidden" textValue="Hidden">Hidden</SelectItem>
        <SelectItem id="archived" textValue="Archived">Archived</SelectItem>
        <SelectItem id="all" textValue="All statuses">All statuses</SelectItem>
      </Select>

      {!bespoke && <Select
        aria-label="Filter catalog by availability"
        selectedKey={availabilityFilter}
        onSelectionChange={(key) => {
          const next = String(key);
          if (
            next === "any" ||
            next === "in_stock" ||
            next === "low_stock" ||
            next === "out_of_stock" ||
            next === "made_to_order"
          ) {
            setAvailabilityFilter(next);
          }
        }}
        className="w-fit shrink-0"
      >
        <SelectItem id="any" textValue="Any availability">Any availability</SelectItem>
        <SelectItem id="in_stock" textValue="In stock">In stock</SelectItem>
        <SelectItem id="low_stock" textValue="Low stock">Low stock</SelectItem>
        <SelectItem id="out_of_stock" textValue="Out of stock">Out of stock</SelectItem>
        <SelectItem id="made_to_order" textValue="Made to order">Made to order</SelectItem>
      </Select>}

      <InputBase
        aria-label="Search catalog"
        placeholder="Search catalog"
        leadingIcon={RiSearchLine}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        fieldClassName="min-w-0 sm:w-[220px] sm:min-w-[180px]"
      />
    </>
  );

  return (
    <>
      <PageHeader
        title="Catalog"
        action={
          <Button leadingIcon={RiAddLine} onClick={() => setDialog({ open: true, item: null })}>
            New item
          </Button>
        }
      />

      {actionError && (
        <p role="alert" className="text-xs text-destructive">
          {actionError}
        </p>
      )}

      <WorkspaceDataTable
        ariaLabel="Catalog"
        columns={bespoke ? columns.filter(({ id }) => id !== "variants" && id !== "availability") : columns}
        data={visibleItems}
        emptyMessage={
          items.length === 0
            ? bespoke ? "Add a garment or service to the catalog." : "No items in the catalog. Add a product or service."
            : "No matching items."
        }
        itemLabel="item"
        getRowId={(item) => item.id}
        toolbar={toolbar}
        pageSize={10}
        minTableWidth="min-w-[280px] md:min-w-[900px]"
        columnWidths={{
          item: "md:w-[240px]",
          sku: "hidden md:table-cell md:w-[120px]",
          variants: "hidden md:table-cell md:w-[220px]",
          availability: "md:w-[140px]",
          enquiries: "md:w-[110px]",
          price: "md:w-[140px]",
          actions: "sticky end-0 z-10 w-10 border-s bg-card md:static md:w-[60px] md:border-s-0 md:bg-transparent",
        }}
      />

      {dialog.open && (
        <CatalogItemDialog
          bespoke={bespoke}
          item={dialog.item}
          onClose={() => setDialog({ open: false, item: null })}
          onSaved={() => setDialog({ open: false, item: null })}
        />
      )}

      {enquiryItem && (
        <CatalogEnquiryDialog
          key={enquiryItem.id}
          item={enquiryItem}
          onClose={() => setEnquiryItem(null)}
        />
      )}
    </>
  );
}
