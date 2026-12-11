"use client";

import type { ExpenseEntryRecord, listWorkspacePaymentTransactions, OrderRecord } from "@luna/database";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createExpenseAction } from "@/app/cimantikos-actions";
import { attachPaymentEvidenceAction, reconcilePaymentAction } from "@/app/payment-evidence-actions";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetBody, SheetHeader, SheetOverlay } from "@/components/sheet";
import { FilterGroup, FilterOption } from "@/components/workspace-controls";

const transactionViews = [
  { id: "all", label: "All" },
  { id: "Payment", label: "Payments" },
  { id: "Expense", label: "Expenses" },
  { id: "Owner withdrawal", label: "Owner withdrawals" },
] as const;
type TransactionView = (typeof transactionViews)[number]["id"];
const methods: Record<string, string> = { momo: "MoMo", bank_transfer: "Bank transfer", cash: "Cash", card: "Card" };

function formatAmount(amount: number, currency: string) {
  return new Intl.NumberFormat("en-GH", { style: "currency", currency }).format(amount / 100);
}

export function TransactionsPage({ month, orders, expenses, payments }: {
  month: string;
  orders: Pick<OrderRecord, "id" | "orderNumber">[];
  expenses: ExpenseEntryRecord[];
  payments: Awaited<ReturnType<typeof listWorkspacePaymentTransactions>>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState<TransactionView>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [outgoingKind, setOutgoingKind] = useState<"business_expense" | "owner_withdrawal">("business_expense");
  const rows = [
    ...payments.map((payment) => ({
      id: payment.id, date: payment.date, label: "Payment", detail: payment.contactName,
      order: payment.orderNumber, reference: payment.reference, method: payment.method, currency: payment.currency,
      amount: payment.amountMinor,
      category: null,
      evidence: payment.hasEvidence ? "attached" : "missing",
      reconciled: payment.reconciled,
    })),
    ...expenses.map((expense) => ({
      id: expense.id, date: expense.incurredAt,
      label: expense.kind === "owner_withdrawal" ? "Owner withdrawal" : "Expense",
      detail: expense.description, order: expense.orderNumber, reference: expense.reference,
      method: expense.method, currency: expense.currency, amount: -expense.amountMinor,
      category: expense.category,
      evidence: null,
      reconciled: null,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const visibleRows = view === "all" ? rows : rows.filter((row) => row.label === view);
  const selected = rows.find(({ id }) => id === selectedId);

  async function recordOutgoing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      const result = await createExpenseAction({
        kind: outgoingKind, description: fields.get("description"),
        category: outgoingKind === "owner_withdrawal" ? "Owner withdrawal" : fields.get("category"),
        recipientName: fields.get("recipient") || null,
        amountMinor: Math.round(Number(fields.get("amount")) * 100), method: fields.get("method"),
        reference: fields.get("reference") || null, incurredAt: fields.get("date"),
        orderId: fields.get("order") || null,
      });
      if (!result.ok) { setError(result.error ?? "Could not save transaction."); return; }
      setOpen(false);
      router.refresh();
    } catch {
      setError("Could not save transaction. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Transactions" description="Order payments, expenses, and owner withdrawals."
        action={<div className="flex flex-wrap gap-2">
          <Button variant="outline" render={<Link href="/orders" />}>Record order payment</Button>
          <Button onClick={() => {
            setError("");
            setOutgoingKind(view === "Owner withdrawal" ? "owner_withdrawal" : "business_expense");
            setOpen(true);
          }}>Record expense or withdrawal</Button>
        </div>} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterGroup aria-label="Transaction type" selectedKeys={new Set([view])} onSelectionChange={(keys) => {
          const selectedView = transactionViews.find(({ id }) => keys.has(id));
          if (selectedView) setView(selectedView.id);
        }}>
          {transactionViews.map(({ id, label }) => <FilterOption key={id} id={id}>{label}</FilterOption>)}
        </FilterGroup>
        <form action="/transactions" className="flex w-fit items-center gap-2">
          <Input aria-label="Transaction month" type="month" name="month" defaultValue={month} required />
          <Button variant="outline" type="submit">Apply</Button>
        </form>
      </div>
      {open && (
        <SheetOverlay onClose={() => { if (!saving) setOpen(false); }}>
          <Sheet label="Record expense or withdrawal">
            <SheetHeader title="Record expense or withdrawal" closeLabel="Close outgoing transaction form" onClose={() => setOpen(false)} />
            <SheetBody>
              <form onSubmit={recordOutgoing} className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">Type
                  <select value={outgoingKind} onChange={(event) => setOutgoingKind(event.target.value === "owner_withdrawal" ? "owner_withdrawal" : "business_expense")} className="h-8 border bg-background px-2">
                    <option value="business_expense">Expense</option><option value="owner_withdrawal">Owner withdrawal</option>
                  </select>
                </label>
                <label className="grid gap-1 text-sm">Date paid<Input type="date" name="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label>
                <label className="grid gap-1 text-sm">Amount (GHS)<Input type="number" name="amount" min="0.01" step="0.01" required /></label>
                <label className="grid gap-1 text-sm">Method
                  <select name="method" className="h-8 border bg-background px-2">
                    {Object.entries(methods).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                  </select>
                </label>
                {outgoingKind === "business_expense" && <>
                  <label className="grid gap-1 text-sm">Category<Input name="category" placeholder="For example, tailoring or delivery" maxLength={80} required /></label>
                  <label className="grid gap-1 text-sm">Related order (optional)
                    <select name="order" className="h-8 border bg-background px-2">
                      <option value="">None</option>
                      {orders.map((order) => <option key={order.id} value={order.id}>{order.orderNumber}</option>)}
                    </select>
                  </label>
                </>}
                <label className="grid gap-1 text-sm sm:col-span-2">What was this for?<Input name="description" maxLength={300} required /></label>
                <label className="grid gap-1 text-sm">Paid to (optional)<Input name="recipient" maxLength={120} /></label>
                <label className="grid gap-1 text-sm">Reference (optional)<Input name="reference" maxLength={120} /></label>
                {error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{error}</p>}
                <div className="sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save transaction"}</Button></div>
              </form>
            </SheetBody>
          </Sheet>
        </SheetOverlay>
      )}
      <div className="overflow-x-auto border">
        <table className="w-full min-w-[31rem] text-left text-sm">
          <thead className="border-b"><tr>
            <th scope="col" className="px-3 py-2 font-medium">Date</th>
            <th scope="col" className="px-3 py-2 font-medium">Transaction</th>
            <th scope="col" className="px-3 py-2 font-medium">Payment match</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Amount</th>
          </tr></thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr key={row.id} className="border-b last:border-0">
                <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{row.date.slice(0, 10)}</td>
                <td className="px-3 py-3">
                  <button type="button" className="text-left font-medium hover:underline focus-visible:outline-ring" onClick={() => setSelectedId(row.id)}>{row.detail}</button>
                  <span className="block text-xs text-muted-foreground">{row.label}{row.order ? ` · ${row.order}` : ""}</span>
                </td>
                <td className="px-3 text-muted-foreground">{row.reconciled === true ? "Matched" : row.reconciled === false ? "Unmatched" : "—"}</td>
                <td className="whitespace-nowrap px-3 text-right tabular-nums">{formatAmount(row.amount, row.currency)}</td>
              </tr>
            ))}
            {!visibleRows.length && <tr><td colSpan={4} className="px-3 py-12 text-center text-muted-foreground">No transactions in this view for the selected month.</td></tr>}
          </tbody>
        </table>
      </div>
      {selected && <SheetOverlay onClose={() => setSelectedId(null)}>
        <Sheet label={selected.label}>
          <SheetHeader title={selected.label} closeLabel="Close transaction details" onClose={() => setSelectedId(null)} />
          <SheetBody>
            <p className="text-2xl font-semibold tabular-nums">{formatAmount(selected.amount, selected.currency)}</p>
            <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-muted-foreground">Details</dt><dd>{selected.detail}</dd></div>
              <div><dt className="text-muted-foreground">Date</dt><dd>{selected.date.slice(0, 10)}</dd></div>
              <div><dt className="text-muted-foreground">Order</dt><dd>{selected.order ?? "—"}</dd></div>
              <div><dt className="text-muted-foreground">Method</dt><dd>{methods[selected.method] ?? selected.method}</dd></div>
              <div><dt className="text-muted-foreground">Transaction reference</dt><dd>{selected.reference ?? "—"}</dd></div>
              {selected.category && <div><dt className="text-muted-foreground">Category</dt><dd>{selected.category}</dd></div>}
            </dl>
            {selected.evidence && <section aria-label="Payment evidence" className="mt-6 grid gap-3 border-t pt-4">
              <h3 className="font-medium">Payment evidence</h3>
              {selected.evidence === "attached"
                ? <a className="w-fit text-sm underline underline-offset-2" href={`/api/payment-evidence/${selected.id}`}>Download proof</a>
                : <div><PaymentEvidence key={selected.id} paymentId={selected.id} /></div>}
              {selected.reconciled === true ? <p className="text-sm text-muted-foreground">Matched to source payment</p>
                : selected.evidence === "attached" || selected.reference ? <div><MatchPayment key={selected.id} paymentId={selected.id} /></div>
                : <p className="text-sm text-muted-foreground">Attach proof before marking this payment as matched.</p>}
            </section>}
          </SheetBody>
        </Sheet>
      </SheetOverlay>}
    </>
  );
}

function MatchPayment({ paymentId }: { paymentId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  if (!confirming) return <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(true)}>Mark matched</Button>;
  return <div className="grid min-w-48 gap-2 py-2">
    <p className="text-xs">Confirm you matched this amount and date to the original payment.</p>
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    <div className="flex gap-1">
      <Button type="button" size="sm" disabled={pending} onClick={async () => {
        setPending(true);
        try {
          const result = await reconcilePaymentAction(paymentId);
          if (result.error) setError(result.error);
          else router.refresh();
        } catch { setError("Could not match the payment."); }
        finally { setPending(false); }
      }}>Confirm</Button>
      <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>Cancel</Button>
    </div>
  </div>;
}

function PaymentEvidence({ paymentId }: { paymentId: string }) {
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();
  if (!editing) return <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Attach proof</Button>;
  return (
    <form className="grid min-w-48 gap-2 py-2" action={async (form) => {
      setPending(true);
      setMessage("");
      try {
        const result = await attachPaymentEvidenceAction(form);
        if (result.error) setMessage(result.error);
        else { setEditing(false); router.refresh(); }
      } catch {
        setMessage("Could not upload the file. Choose a PDF, PNG or JPEG up to 750 KB.");
      } finally { setPending(false); }
    }}>
      <input type="hidden" name="paymentId" value={paymentId} />
      <Input type="file" name="evidence" aria-label="Payment evidence" accept=".pdf,.png,.jpg,.jpeg" required />
      {message && <p role="alert" className="text-xs text-destructive">{message}</p>}
      <div className="flex gap-2">
        <Button size="sm" type="submit" disabled={pending}>{pending ? "Uploading…" : "Upload"}</Button>
        <Button size="sm" variant="ghost" type="button" disabled={pending} onClick={() => setEditing(false)}>Cancel</Button>
      </div>
    </form>
  );
}
