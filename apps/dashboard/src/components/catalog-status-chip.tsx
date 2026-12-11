import { StatusBadge } from "@/components/workspace-controls";
import type { CatalogAvailabilityValue, CatalogItemKindValue, CatalogItemStatusValue } from "@luna/database";

type ChipColor = React.ComponentProps<typeof StatusBadge>["color"];

const availabilityDisplay: Record<CatalogAvailabilityValue, { label: string; color: ChipColor }> = {
  in_stock: { label: "In stock", color: "lime" },
  low_stock: { label: "Low stock", color: "yellow" },
  out_of_stock: { label: "Out of stock", color: "rose" },
  made_to_order: { label: "Made to order", color: "cyan" },
};

export function CatalogStatusChip({
  kind,
  status,
  availability,
}: {
  kind: CatalogItemKindValue;
  status: CatalogItemStatusValue;
  availability: CatalogAvailabilityValue | null;
}) {
  if (status === "hidden") return <StatusBadge variant="caption" color="gray">Hidden</StatusBadge>;
  if (status === "archived") return <StatusBadge variant="caption" color="neutral">Archived</StatusBadge>;
  if (kind === "service") return <StatusBadge variant="caption" color="blue">Service</StatusBadge>;
  if (!availability) return <StatusBadge variant="caption" color="gray">Not set</StatusBadge>;

  const display = availabilityDisplay[availability];
  return <StatusBadge variant="caption" color={display.color}>{display.label}</StatusBadge>;
}
