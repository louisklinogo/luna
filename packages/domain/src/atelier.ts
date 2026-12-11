export type OrderKindValue = "individual" | "group";
export type OrderStatusValue = "draft" | "confirmed" | "in_production" | "ready" | "delivered" | "cancelled";
export type GarmentProductionStageValue = "cutting" | "sewing" | "fitting" | "finishing" | "ready" | "delivered";
export type PaymentMethodValue = "momo" | "bank_transfer" | "cash" | "card";
export type ExpenseKindValue = "business_expense" | "owner_withdrawal";
export type TaskStatusValue = "open" | "in_progress" | "done" | "cancelled";
export type TaskPriorityValue = "low" | "normal" | "high" | "urgent";
export type AvailabilityBlockKindValue = "unavailable" | "fitting_window" | "travel" | "production_focus";

export interface GarmentRollupItem {
  quantity: number;
  unitPriceMinor: number;
  unitCostMinor: number;
  productionStage: GarmentProductionStageValue;
  recipientContactId?: string | null;
  recipientLabel?: string | null;
}

export interface PaymentRollupItem {
  amountMinor: number;
}

export interface ExpenseRollupItem {
  kind: ExpenseKindValue;
  amountMinor: number;
}

export interface OrderFinancialRollup {
  garmentLineCount: number;
  garmentUnitsCount: number;
  recipientCount: number;
  readyUnitsCount: number;
  deliveredUnitsCount: number;
  garmentsSubtotalMinor: number;
  effectiveTotalMinor: number;
  paidMinor: number;
  balanceMinor: number;
  overpaidMinor: number;
  directCogsMinor: number;
  grossMarginMinor: number;
  grossMarginPercent: number;
  isFullyPaid: boolean;
}

export function computeOrderRollup(input: {
  totalMinor: number;
  garments: readonly GarmentRollupItem[];
  payments: readonly PaymentRollupItem[];
  linkedExpenses?: readonly ExpenseRollupItem[];
}): OrderFinancialRollup {
  let garmentUnitsCount = 0;
  let readyUnitsCount = 0;
  let deliveredUnitsCount = 0;
  let garmentsSubtotalMinor = 0;
  let baseGarmentCostMinor = 0;
  const recipients = new Set<string>();

  for (const garment of input.garments) {
    const qty = Math.max(1, Math.trunc(garment.quantity || 1));
    garmentUnitsCount += qty;
    garmentsSubtotalMinor += Math.max(0, garment.unitPriceMinor) * qty;
    baseGarmentCostMinor += Math.max(0, garment.unitCostMinor) * qty;

    if (garment.productionStage === "ready" || garment.productionStage === "delivered") {
      readyUnitsCount += qty;
    }
    if (garment.productionStage === "delivered") {
      deliveredUnitsCount += qty;
    }
    if (garment.recipientContactId) {
      recipients.add(`contact:${garment.recipientContactId}`);
    } else if (garment.recipientLabel && garment.recipientLabel.trim()) {
      recipients.add(`label:${garment.recipientLabel.trim().toLocaleLowerCase()}`);
    }
  }

  const effectiveTotalMinor = input.totalMinor > 0 ? input.totalMinor : garmentsSubtotalMinor;
  const paidMinor = input.payments.reduce((sum, p) => sum + Math.max(0, p.amountMinor), 0);
  const balanceMinor = Math.max(0, effectiveTotalMinor - paidMinor);
  const overpaidMinor = Math.max(0, paidMinor - effectiveTotalMinor);

  const extraOrderExpensesMinor = (input.linkedExpenses ?? [])
    .filter((exp) => exp.kind === "business_expense")
    .reduce((sum, exp) => sum + Math.max(0, exp.amountMinor), 0);

  const directCogsMinor = baseGarmentCostMinor + extraOrderExpensesMinor;
  const grossMarginMinor = effectiveTotalMinor - directCogsMinor;
  const grossMarginPercent = effectiveTotalMinor > 0
    ? Math.round((grossMarginMinor / effectiveTotalMinor) * 1000) / 10
    : 0;

  return {
    garmentLineCount: input.garments.length,
    garmentUnitsCount,
    recipientCount: Math.max(1, recipients.size),
    readyUnitsCount,
    deliveredUnitsCount,
    garmentsSubtotalMinor,
    effectiveTotalMinor,
    paidMinor,
    balanceMinor,
    overpaidMinor,
    directCogsMinor,
    grossMarginMinor,
    grossMarginPercent,
    isFullyPaid: effectiveTotalMinor > 0 && balanceMinor === 0,
  };
}

export function formatCurrencyMinor(amountMinor: number, currency = "GHS"): string {
  const major = amountMinor / 100;
  const formatted = new Intl.NumberFormat("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(major);
  if (currency.toUpperCase() === "GHS") {
    return `GHS ${formatted}`;
  }
  return `${currency.toUpperCase()} ${formatted}`;
}

export function formatOrderNumber(year: number, sequence: number): string {
  return `CMK-${year}-${String(sequence).padStart(4, "0")}`;
}
