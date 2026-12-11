"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  RiAddLine,
  RiBankCardLine,
  RiCheckLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiGroupLine,
  RiMoneyDollarCircleLine,
  RiSearchLine,
  RiShirtLine,
} from "@remixicon/react";
import type {
  CatalogItemRecord,
  ClientMeasurementRecord,
  GarmentProductionStageValue,
  OrderRecord,
  OrderStatusValue,
  PaymentMethodValue,
  WorkspaceContactRecord,
} from "@luna/database";
import {
  createOrderAction,
  recordPaymentAction,
  updateGarmentStageAction,
  updateOrderStatusAction,
} from "@/app/cimantikos-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge, FilterGroup, FilterOption } from "@/components/workspace-controls";
import { Button } from "@/components/workspace-button";
import { Input, InputBase, Select, SelectItem, Textarea } from "@/components/workspace-fields";
import { PageHeader } from "@/components/page-header";
import { Sheet, SheetBody, SheetHeader, SheetOverlay } from "@/components/sheet";
import { downloadOrderDocument } from "@/lib/order-documents";

type OrderFilter = "all" | "in_production" | "ready" | "balance_due" | "delivered";

const GARMENT_STAGES: { id: GarmentProductionStageValue; label: string }[] = [
  { id: "cutting", label: "Cutting" },
  { id: "sewing", label: "Sewing" },
  { id: "fitting", label: "Fitting" },
  { id: "finishing", label: "Finishing" },
  { id: "ready", label: "Ready" },
  { id: "delivered", label: "Delivered" },
];

const ORDER_STATUS_META: Record<OrderStatusValue, { label: string; color: "neutral" | "blue" | "orange" | "lime" | "rose" }> = {
  draft: { label: "Draft", color: "neutral" },
  confirmed: { label: "Confirmed", color: "blue" },
  in_production: { label: "In production", color: "orange" },
  ready: { label: "Ready for pickup", color: "lime" },
  delivered: { label: "Delivered", color: "lime" },
  cancelled: { label: "Cancelled", color: "rose" },
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethodValue, string> = {
  momo: "Mobile Money (MoMo)",
  cash: "Cash",
  bank_transfer: "Bank Transfer",
  card: "Card / POS",
};

function formatCurrencyMinor(minor: number, currency = "GHS"): string {
  const major = minor / 100;
  try {
    return new Intl.NumberFormat("en-GH", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${currency} ${major.toFixed(2)}`;
  }
}

function formatDateLabel(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(iso));
}

export function OrdersPage({
  workspaceName,
  orders,
  contacts,
  measurements,
  catalogItems,
}: {
  workspaceName: string;
  orders: OrderRecord[];
  contacts: WorkspaceContactRecord[];
  measurements: ClientMeasurementRecord[];
  catalogItems: CatalogItemRecord[];
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [query, setQuery] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [isNewOrderOpen, setIsNewOrderOpen] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const selectedOrder = useMemo(
    () => orders.find((order) => order.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );

  const stats = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== "cancelled" && o.status !== "delivered");
    const activeUnits = activeOrders.reduce((sum, o) => sum + o.garmentUnitsCount, 0);
    const totalCollected = orders
      .filter((o) => o.status !== "cancelled")
      .reduce((sum, o) => sum + o.paidMinor, 0);
    const totalBalance = orders
      .filter((o) => o.status !== "cancelled")
      .reduce((sum, o) => sum + o.balanceMinor, 0);

    return [
      { label: "Active orders", value: String(activeOrders.length) },
      { label: "Garments in studio", value: String(activeUnits) },
      { label: "Collected", value: formatCurrencyMinor(totalCollected) },
      { label: "Balance due", value: formatCurrencyMinor(totalBalance) },
    ];
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return orders.filter((order) => {
      if (filter === "in_production" && order.status !== "in_production" && order.status !== "confirmed") return false;
      if (filter === "ready" && order.status !== "ready") return false;
      if (filter === "delivered" && order.status !== "delivered") return false;
      if (filter === "balance_due" && (order.balanceMinor <= 0 || order.status === "cancelled")) return false;
      if (!normalized) return true;
      const haystack = [
        order.orderNumber,
        order.contactName,
        order.contactPhone ?? "",
        order.groupTitle ?? "",
        ...order.garments.map((g) => `${g.garmentType} ${g.recipientLabel ?? ""} ${g.fabricNotes ?? ""}`),
      ]
        .join(" ")
        .toLocaleLowerCase();
      return haystack.includes(normalized);
    });
  }, [orders, filter, query]);

  return (
    <>
      <PageHeader
        title="Orders & Production"
        action={(
          <Button leadingIcon={RiAddLine} onClick={() => setIsNewOrderOpen(true)}>
            New order
          </Button>
        )}
      />

      {bannerError && (
        <p role="alert" className="text-sm text-destructive">
          {bannerError}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value }) => (
          <Card key={label} size="sm">
            <CardHeader><CardTitle>{label}</CardTitle></CardHeader>
            <CardContent className="text-xl tabular-nums">{value}</CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-col gap-4 rounded-none border border-border bg-muted p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <FilterGroup
            aria-label="Filter orders"
            selectedKeys={new Set([filter])}
            onSelectionChange={(keys) => {
              const key = [...keys][0];
              if (
                key === "all"
                || key === "in_production"
                || key === "ready"
                || key === "balance_due"
                || key === "delivered"
              ) {
                setFilter(key);
              }
            }}
            className="w-fit"
          >
            <FilterOption id="all">All ({orders.length})</FilterOption>
            <FilterOption id="in_production">In studio</FilterOption>
            <FilterOption id="ready">Ready</FilterOption>
            <FilterOption id="balance_due">Balance due</FilterOption>
            <FilterOption id="delivered">Delivered</FilterOption>
          </FilterGroup>

          <InputBase
            aria-label="Search orders"
            placeholder="Search order #, client, garment…"
            leadingIcon={RiSearchLine}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            fieldClassName="min-w-0 sm:w-[260px]"
          />
        </div>

        {visibleOrders.length === 0 ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-none border border-dashed border-border p-8 text-center">
            <p className="text-sm font-medium text-foreground">
              {orders.length === 0 ? "No bespoke orders yet" : "No orders match this filter"}
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              {orders.length === 0
                ? "Create a new individual or wedding-party order to track cutting, sewing, fittings, and MoMo/cash balances."
                : "Try clearing your search term or switching order filters."}
            </p>
            {orders.length === 0 && (
              <Button leadingIcon={RiAddLine} onClick={() => setIsNewOrderOpen(true)}>
                Create first order
              </Button>
            )}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {visibleOrders.map((order) => {
              const statusMeta = ORDER_STATUS_META[order.status];
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => {
                    setBannerError(null);
                    setSelectedOrderId(order.id);
                  }}
                  className="flex flex-col justify-between gap-4 rounded-none border border-border bg-card p-4 text-start shadow-xs transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring outline-none"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-muted-foreground">
                          {order.orderNumber}
                        </span>
                        {order.orderKind === "group" && (
                          <StatusBadge variant="caption" color="purple">
                            <RiGroupLine className="me-1 size-3" />
                            Group
                          </StatusBadge>
                        )}
                      </div>
                      <StatusBadge variant="bold" color={statusMeta.color}>
                        {statusMeta.label}
                      </StatusBadge>
                    </div>

                    <div>
                      <p className="truncate text-lg font-semibold text-foreground">
                        {order.groupTitle || order.contactName}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        {order.groupTitle ? `Lead: ${order.contactName}` : order.contactPhone ?? "WhatsApp client"}
                      </p>
                    </div>

                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {order.garments.slice(0, 3).map((garment) => (
                        <StatusBadge key={garment.id} variant="caption" color="neutral">
                          {garment.quantity}× {garment.garmentType} · {garment.productionStage}
                        </StatusBadge>
                      ))}
                      {order.garments.length > 3 && (
                        <StatusBadge variant="caption" color="neutral">
                          +{order.garments.length - 3} more
                        </StatusBadge>
                      )}
                    </div>
                  </div>

                  <div className="flex items-end justify-between border-t border-border pt-3">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {order.eventDate ? `Event: ${formatDateLabel(order.eventDate)}` : `Created ${formatDateLabel(order.createdAt)}`}
                      </p>
                      <p className="text-sm font-medium text-foreground tabular-nums">
                        Total: {formatCurrencyMinor(order.effectiveTotalMinor, order.currency)}
                      </p>
                    </div>
                    <div className="text-end">
                      {order.balanceMinor > 0 ? (
                        <StatusBadge variant="bold" color="yellow">
                          Due {formatCurrencyMinor(order.balanceMinor, order.currency)}
                        </StatusBadge>
                      ) : (
                        <StatusBadge variant="bold" color="lime">
                          Paid in full
                        </StatusBadge>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedOrder && (
        <OrderDetailSheet
          workspaceName={workspaceName}
          order={selectedOrder}
          onClose={() => setSelectedOrderId(null)}
          onChanged={() => router.refresh()}
        />
      )}

      {isNewOrderOpen && (
        <NewOrderDialog
          contacts={contacts}
          measurements={measurements}
          catalogItems={catalogItems}
          onClose={() => setIsNewOrderOpen(false)}
          onCreated={(newId) => {
            setIsNewOrderOpen(false);
            setSelectedOrderId(newId);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

// ── Order Detail & Production Slide-Over Sheet ───────────────────────────────

function OrderDetailSheet({
  workspaceName,
  order,
  onClose,
  onChanged,
}: {
  workspaceName: string;
  order: OrderRecord;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState(() =>
    order.balanceMinor > 0 ? (order.balanceMinor / 100).toFixed(2) : "",
  );
  const [payMethod, setPayMethod] = useState<PaymentMethodValue>("momo");
  const [payReference, setPayReference] = useState("");
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payNotes, setPayNotes] = useState("");
  const [isRecordingPayment, setIsRecordingPayment] = useState(false);

  async function handleStageChange(garmentId: string, stage: GarmentProductionStageValue) {
    setBusyId(garmentId);
    setError(null);
    const result = await updateGarmentStageAction(garmentId, stage);
    setBusyId(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onChanged();
  }

  async function handleOrderStatusChange(status: OrderStatusValue) {
    setBusyId("order-status");
    setError(null);
    const result = await updateOrderStatusAction(order.id, status);
    setBusyId(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onChanged();
  }

  async function handleRecordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const numeric = Number.parseFloat(payAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError("Enter a valid payment amount in GHS.");
      return;
    }
    setIsRecordingPayment(true);
    setError(null);
    const result = await recordPaymentAction({
      orderId: order.id,
      amountMinor: Math.round(numeric * 100),
      currency: order.currency,
      method: payMethod,
      reference: payReference || null,
      notes: payNotes || null,
      receivedAt: payDate,
    });
    setIsRecordingPayment(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setPayAmount("");
    setPayReference("");
    setPayNotes("");
    onChanged();
  }

  return (
    <SheetOverlay onClose={onClose}>
      <Sheet label={`Order ${order.orderNumber}`} className="max-w-2xl">
        <SheetHeader
          title={`${order.orderNumber} · ${order.groupTitle || order.contactName}`}
          onClose={onClose}
          closeLabel="Close order details"
        />
        <SheetBody className="border-t border-border">
          <div className="flex flex-col gap-6">
            {order.status !== "draft" && order.status !== "cancelled" && (
              <div className="flex justify-end">
                <Button type="button" size="small" variant="secondary" onClick={() => {
                  void downloadOrderDocument(workspaceName, order).catch(() => setError("Could not download the invoice."));
                }}>Download invoice</Button>
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            {/* Financial & Status Summary */}
            <div className="grid gap-3 rounded-none border border-border bg-muted p-4 sm:grid-cols-3">
              <div>
                <span className="text-xs text-muted-foreground">Order Total</span>
                <p className="text-lg font-semibold text-foreground tabular-nums">
                  {formatCurrencyMinor(order.effectiveTotalMinor, order.currency)}
                </p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Paid to Date</span>
                <p className="text-lg font-semibold text-secondary-foreground tabular-nums">
                  {formatCurrencyMinor(order.paidMinor, order.currency)}
                </p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Balance Due</span>
                <p className="text-lg font-semibold text-foreground tabular-nums">
                  {formatCurrencyMinor(order.balanceMinor, order.currency)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">{order.contactName}</p>
                <p className="text-xs text-muted-foreground">
                  {order.contactPhone ?? "No phone"} · Event: {formatDateLabel(order.eventDate)}
                </p>
              </div>
              <div className="w-48">
                <Select
                  aria-label="Order status"
                  selectedKey={order.status}
                  isDisabled={busyId === "order-status"}
                  onSelectionChange={(key) => {
                    if (typeof key === "string") void handleOrderStatusChange(key as OrderStatusValue);
                  }}
                >
                  <SelectItem id="draft">Draft</SelectItem>
                  <SelectItem id="confirmed">Confirmed</SelectItem>
                  <SelectItem id="in_production">In production</SelectItem>
                  <SelectItem id="ready">Ready for pickup</SelectItem>
                  <SelectItem id="delivered">Delivered</SelectItem>
                  <SelectItem id="cancelled">Cancelled</SelectItem>
                </Select>
              </div>
            </div>

            {order.notes && (
              <div className="rounded-none border border-border bg-muted p-3 text-sm text-muted-foreground">
                {order.notes}
              </div>
            )}

            {/* Garment Production Pipeline */}
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium font-semibold text-foreground">
                  Garment Production ({order.garments.length})
                </h3>
                <span className="text-xs text-muted-foreground">
                  {order.readyUnitsCount + order.deliveredUnitsCount}/{order.garmentUnitsCount} ready or delivered
                </span>
              </div>

              <div className="flex flex-col gap-3">
                {order.garments.map((garment) => (
                  <div
                    key={garment.id}
                    className="flex flex-col gap-3 rounded-none border border-border bg-muted p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          {garment.quantity}× {garment.garmentType}
                          {garment.recipientLabel ? ` — ${garment.recipientLabel}` : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {garment.fabricNotes || "Standard atelier fabric"}
                          {garment.assignedTailor ? ` · Tailor: ${garment.assignedTailor}` : ""}
                        </p>
                      </div>
                      <span className="text-sm font-medium text-foreground tabular-nums">
                        {formatCurrencyMinor(garment.unitPriceMinor * garment.quantity, order.currency)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {GARMENT_STAGES.map((stage) => {
                        const isActive = garment.productionStage === stage.id;
                        return (
                          <button
                            key={stage.id}
                            type="button"
                            disabled={busyId === garment.id}
                            onClick={() => void handleStageChange(garment.id, stage.id)}
                            className={
                              isActive
                                ? "inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-white"
                                : "inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-accent"
                            }
                          >
                            {isActive && <RiCheckLine className="size-3.5" />}
                            {stage.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Payments & Balance Collection */}
            <section className="flex flex-col gap-3 border-t border-border pt-4">
              <h3 className="text-sm font-medium font-semibold text-foreground">
                Payments ({order.payments.length})
              </h3>

              {order.payments.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {order.payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex items-center justify-between rounded-none border border-border bg-muted px-3 py-2.5"
                    >
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          {PAYMENT_METHOD_LABELS[payment.method]}
                          {payment.reference ? ` · Ref: ${payment.reference}` : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateLabel(payment.receivedAt)}
                          {payment.notes ? ` — ${payment.notes}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <span className="text-sm font-semibold tabular-nums">+{formatCurrencyMinor(payment.amountMinor, payment.currency)}</span>
                        <Button type="button" size="small" variant="secondary" onClick={() => {
                          void downloadOrderDocument(workspaceName, order, payment).catch(() => setError("Could not download the receipt."));
                        }}>Download receipt</Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
              )}

              <form onSubmit={handleRecordPayment} className="mt-2 flex flex-col gap-3 rounded-none border border-border bg-muted p-4">
                <p className="text-sm font-medium font-semibold text-foreground">Record payment</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label={`Amount (${order.currency})`}
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="e.g. 1500.00"
                    value={payAmount}
                    onChange={setPayAmount}
                    isRequired
                  />
                  <Input label="Date received" type="date" value={payDate} onChange={setPayDate} isRequired />
                  <div>
                    <span className="mb-1.5 block text-sm font-medium text-foreground">Method</span>
                    <Select
                      aria-label="Payment method"
                      selectedKey={payMethod}
                      onSelectionChange={(key) => {
                        if (typeof key === "string") setPayMethod(key as PaymentMethodValue);
                      }}
                    >
                      <SelectItem id="momo">Mobile Money (MoMo)</SelectItem>
                      <SelectItem id="cash">Cash</SelectItem>
                      <SelectItem id="bank_transfer">Bank Transfer</SelectItem>
                      <SelectItem id="card">Card / POS</SelectItem>
                    </Select>
                  </div>
                  <Input
                    label="Transaction reference"
                    placeholder="MoMo ID / receipt #"
                    value={payReference}
                    onChange={setPayReference}
                  />
                  <Input
                    label="Notes"
                    placeholder="Deposit, balance, alteration fee…"
                    value={payNotes}
                    onChange={setPayNotes}
                  />
                </div>
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    size="small"
                    leadingIcon={RiMoneyDollarCircleLine}
                    disabled={isRecordingPayment}
                  >
                    {isRecordingPayment ? "Saving…" : "Record payment"}
                  </Button>
                </div>
              </form>
            </section>
          </div>
        </SheetBody>
      </Sheet>
    </SheetOverlay>
  );
}

// ── New Order Modal ──────────────────────────────────────────────────────────

interface DraftGarmentRow {
  key: string;
  garmentType: string;
  recipientLabel: string;
  quantity: string;
  unitPriceMajor: string;
  fabricNotes: string;
  assignedTailor: string;
  measurementId: string;
}

function NewOrderDialog({
  contacts,
  measurements,
  catalogItems,
  onClose,
  onCreated,
}: {
  contacts: WorkspaceContactRecord[];
  measurements: ClientMeasurementRecord[];
  catalogItems: CatalogItemRecord[];
  onClose: () => void;
  onCreated: (orderId: string) => void;
}) {
  const [contactId, setContactId] = useState<string>(contacts[0]?.id ?? "");
  const [orderKind, setOrderKind] = useState<"individual" | "group">("individual");
  const [groupTitle, setGroupTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [notes, setNotes] = useState("");
  const [depositMajor, setDepositMajor] = useState("");
  const [depositMethod, setDepositMethod] = useState<PaymentMethodValue>("momo");
  const [depositRef, setDepositRef] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clientMeasurements = useMemo(
    () => measurements.filter((m) => m.contactId === contactId),
    [measurements, contactId],
  );

  const [rows, setRows] = useState<DraftGarmentRow[]>(() => [
    {
      key: "row-1",
      garmentType: catalogItems[0]?.name ?? "3-Piece Bespoke Agbada",
      recipientLabel: "",
      quantity: "1",
      unitPriceMajor: catalogItems[0] ? (catalogItems[0].priceMinor / 100).toFixed(2) : "2800.00",
      fabricNotes: "",
      assignedTailor: "",
      measurementId: "",
    },
  ]);

  function addRow() {
    setRows((current) => [
      ...current,
      {
        key: `row-${Date.now()}`,
        garmentType: "",
        recipientLabel: "",
        quantity: "1",
        unitPriceMajor: "",
        fabricNotes: "",
        assignedTailor: "",
        measurementId: clientMeasurements[0]?.id ?? "",
      },
    ]);
  }

  function updateRow(key: string, patch: Partial<DraftGarmentRow>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function removeRow(key: string) {
    setRows((current) => (current.length > 1 ? current.filter((row) => row.key !== key) : current));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!contactId) {
      setError("Select a client first (create one in Contacts if needed).");
      return;
    }

    const parsedGarments = rows
      .map((row) => {
        const type = row.garmentType.trim();
        const qty = Math.max(1, Number.parseInt(row.quantity, 10) || 1);
        const price = Number.parseFloat(row.unitPriceMajor);
        if (!type || !Number.isFinite(price) || price < 0) return null;
        return {
          garmentType: type,
          recipientLabel: row.recipientLabel.trim() || null,
          quantity: qty,
          unitPriceMinor: Math.round(price * 100),
          fabricNotes: row.fabricNotes.trim() || null,
          assignedTailor: row.assignedTailor.trim() || null,
          measurementId: row.measurementId || clientMeasurements[0]?.id || null,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (parsedGarments.length === 0) {
      setError("Enter at least one garment with a valid price.");
      return;
    }

    const depositFloat = Number.parseFloat(depositMajor);
    const initialPayment = Number.isFinite(depositFloat) && depositFloat > 0
      ? {
          amountMinor: Math.round(depositFloat * 100),
          method: depositMethod,
          reference: depositRef.trim() || null,
        }
      : null;

    setIsSaving(true);
    setError(null);
    const result = await createOrderAction({
      orderKind,
      groupTitle: orderKind === "group" ? groupTitle.trim() || null : null,
      contactId,
      eventDate: eventDate || null,
      status: "confirmed",
      currency: "GHS",
      notes: notes.trim() || null,
      garments: parsedGarments,
      initialPayment,
    });
    setIsSaving(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }
    onCreated(result.data.id);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-0 sm:max-w-3xl">
          <div className="flex items-start justify-between gap-4 border-b border-border p-5 sm:p-6">
            <div>
              <DialogTitle>
                New bespoke order
              </DialogTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Log garments, fabric specs, event target dates, and initial MoMo or cash deposit.
              </p>
            </div>
            <Button
              variant="ghost"
              iconOnly
              leadingIcon={RiCloseLine}
              aria-label="Close dialog"
              onClick={onClose}
            />
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5 p-5 sm:p-6">
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="mb-1.5 block text-sm font-medium text-foreground">Client</span>
                <Select
                  aria-label="Client"
                  placeholder="Select client"
                  selectedKey={contactId || null}
                  onSelectionChange={(key) => {
                    if (typeof key === "string") setContactId(key);
                  }}
                >
                  {contacts.map((contact) => (
                    <SelectItem key={contact.id} id={contact.id}>
                      {contact.displayName} {contact.phone ? `(${contact.phone})` : ""}
                    </SelectItem>
                  ))}
                </Select>
              </div>

              <div>
                <span className="mb-1.5 block text-sm font-medium text-foreground">Order type</span>
                <FilterGroup
                  aria-label="Order type"
                  selectedKeys={new Set([orderKind])}
                  onSelectionChange={(keys) => {
                    const key = [...keys][0];
                    if (key === "individual" || key === "group") setOrderKind(key);
                  }}
                  className="w-full"
                >
                  <FilterOption id="individual">Individual</FilterOption>
                  <FilterOption id="group">Group / Wedding</FilterOption>
                </FilterGroup>
              </div>

              {orderKind === "group" && (
                <Input
                  label="Group or wedding title"
                  placeholder="e.g. Mensah Groom & Groomsmen"
                  value={groupTitle}
                  onChange={setGroupTitle}
                />
              )}

              <Input
                label="Event / delivery target date"
                type="date"
                value={eventDate}
                onChange={setEventDate}
              />
            </div>

            {/* Garment Items */}
            <div className="flex flex-col gap-3 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium font-semibold text-foreground">
                  Garment items ({rows.length})
                </span>
                <Button type="button" variant="secondary" size="small" leadingIcon={RiShirtLine} onClick={addRow}>
                  Add garment
                </Button>
              </div>

              {rows.map((row, index) => (
                <div
                  key={row.key}
                  className="flex flex-col gap-3 rounded-none border border-border bg-muted p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Garment #{index + 1}
                    </span>
                    {rows.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="small"
                        iconOnly
                        leadingIcon={RiDeleteBinLine}
                        aria-label="Remove garment"
                        onClick={() => removeRow(row.key)}
                      />
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <Input
                      label="Garment description"
                      placeholder="e.g. 3-Piece Agbada, Kaftan"
                      value={row.garmentType}
                      onChange={(value) => updateRow(row.key, { garmentType: value })}
                      isRequired
                    />
                    <Input
                      label="Quantity"
                      type="number"
                      value={row.quantity}
                      onChange={(value) => updateRow(row.key, { quantity: value })}
                      isRequired
                    />
                    <Input
                      label="Unit price (GHS)"
                      type="number"
                      placeholder="2500.00"
                      value={row.unitPriceMajor}
                      onChange={(value) => updateRow(row.key, { unitPriceMajor: value })}
                      isRequired
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    {orderKind === "group" && (
                      <Input
                        label="Recipient / groomsman"
                        placeholder="e.g. Best Man — Kojo"
                        value={row.recipientLabel}
                        onChange={(value) => updateRow(row.key, { recipientLabel: value })}
                      />
                    )}
                    <Input
                      label="Fabric & embroidery notes"
                      placeholder="Navy Guinea brocade, gold trim"
                      value={row.fabricNotes}
                      onChange={(value) => updateRow(row.key, { fabricNotes: value })}
                    />
                    <Input
                      label="Assigned tailor"
                      placeholder="e.g. Master Kwame"
                      value={row.assignedTailor}
                      onChange={(value) => updateRow(row.key, { assignedTailor: value })}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Initial Deposit */}
            <div className="flex flex-col gap-3 border-t border-border pt-4">
              <span className="text-sm font-medium font-semibold text-foreground">
                Initial deposit (optional)
              </span>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  label="Deposit amount (GHS)"
                  type="number"
                  placeholder="0.00"
                  value={depositMajor}
                  onChange={setDepositMajor}
                />
                <div>
                  <span className="mb-1.5 block text-sm font-medium text-foreground">Method</span>
                  <Select
                    aria-label="Deposit method"
                    selectedKey={depositMethod}
                    onSelectionChange={(key) => {
                      if (typeof key === "string") setDepositMethod(key as PaymentMethodValue);
                    }}
                  >
                    <SelectItem id="momo">Mobile Money (MoMo)</SelectItem>
                    <SelectItem id="cash">Cash</SelectItem>
                    <SelectItem id="bank_transfer">Bank Transfer</SelectItem>
                    <SelectItem id="card">Card / POS</SelectItem>
                  </Select>
                </div>
                <Input
                  label="Reference"
                  placeholder="MoMo transaction ID"
                  value={depositRef}
                  onChange={setDepositRef}
                />
              </div>
            </div>

            <Textarea
              label="Atelier order notes"
              placeholder="Fitting preferences, rush delivery instructions…"
              value={notes}
              onChange={setNotes}
              rows={2}
            />

            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" leadingIcon={RiBankCardLine} disabled={isSaving}>
                {isSaving ? "Creating order…" : "Create order"}
              </Button>
            </div>
          </form>
      </DialogContent>
    </Dialog>
  );
}
