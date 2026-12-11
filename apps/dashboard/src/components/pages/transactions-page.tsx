"use client";

import type { ExpenseEntryRecord, listWorkspacePaymentTransactions, OrderRecord } from "@luna/database";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createExpenseAction } from "@/app/cimantikos-actions";
import { attachPaymentEvidenceAction, reconcilePaymentAction } from "@/app/payment-evidence-actions";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
  const rows = [
    ...payments.map((payment) => ({
      id: payment.id, date: payment.date, label: "Payment", detail: payment.contactName,
      order: payment.orderNumber, reference: payment.reference, method: payment.method, currency: payment.currency,
      amount: payment.amountMinor,
      evidence: payment.hasEvidence ? "attached" : "missing",
      reconciled: payment.reconciled,
    })),
    ...expenses.map((expense) => ({
      id: expense.id, date: expense.incurredAt,
      label: expense.kind === "owner_withdrawal" ? "Owner withdrawal" : "Expense",
      detail: expense.description, order: expense.orderNumber, reference: expense.reference,
      method: expense.method, currency: expense.currency, amount: -expense.amountMinor,
      evidence: null,
      reconciled: null,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  async function recordOutgoing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      const result = await createExpenseAction({
        kind: fields.get("kind"), description: fields.get("description"), category: fields.get("category"),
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
        action={<Button onClick={() => setOpen(!open)}>{open ? "Close form" : "Record outgoing"}</Button>} />
      <form action="/transactions" className="flex w-fit items-center gap-2">
        <Input aria-label="Transaction month" type="month" name="month" defaultValue={month} required />
        <Button variant="outline" type="submit">Apply</Button>
      </form>
      {open && (
        <form onSubmit={recordOutgoing} className="grid gap-4 border p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1 text-sm">Type<select name="kind" className="h-8 border bg-background px-2"><option value="business_expense">Expense</option><option value="owner_withdrawal">Owner withdrawal</option></select></label>
          <label className="grid gap-1 text-sm">Date<Input type="date" name="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label>
          <label className="grid gap-1 text-sm">Amount (GHS)<Input type="number" name="amount" min="0.01" step="0.01" required /></label>
          <label className="grid gap-1 text-sm">Method<select name="method" className="h-8 border bg-background px-2"><option value="momo">MoMo</option><option value="bank_transfer">Bank transfer</option><option value="cash">Cash</option><option value="card">Card</option></select></label>
          <label className="grid gap-1 text-sm">Category<Input name="category" maxLength={80} required /></label>
          <label className="grid gap-1 text-sm">Description<Input name="description" maxLength={300} required /></label>
          <label className="grid gap-1 text-sm">Reference<Input name="reference" maxLength={120} /></label>
          <label className="grid gap-1 text-sm">Related order<select name="order" className="h-8 border bg-background px-2"><option value="">None</option>{orders.map((order) => <option key={order.id} value={order.id}>{order.orderNumber}</option>)}</select></label>
          {error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{error}</p>}
          <div className="sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save transaction"}</Button></div>
        </form>
      )}
      <div className="overflow-x-auto border">
        <table className="w-full text-left text-sm">
          <thead className="border-b"><tr>{["Date", "Type", "Details", "Order", "Method", "Reference", "Amount", "Evidence"].map((label) => <th key={label} scope="col" className="px-3 py-2 font-medium">{label}</th>)}</tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b last:border-0">
                <td className="whitespace-nowrap px-3 py-3">{row.date.slice(0, 10)}</td><td className="px-3">{row.label}</td><td className="px-3">{row.detail}</td>
                <td className="px-3">{row.order ?? "—"}</td><td className="px-3">{row.method.replaceAll("_", " ")}</td><td className="px-3">{row.reference ?? "—"}</td>
                <td className="whitespace-nowrap px-3 tabular-nums">{new Intl.NumberFormat("en-GH", { style: "currency", currency: row.currency }).format(row.amount / 100)}</td>
                <td className="px-3">{row.evidence === "attached" ? (
                  <a className="underline underline-offset-2" href={`/api/payment-evidence/${row.id}`}>Download proof</a>
                ) : row.evidence === "missing" ? <PaymentEvidence paymentId={row.id} /> : "—"}
                {row.reconciled === true ? <span className="mt-1 block text-xs text-muted-foreground">Matched</span>
                  : row.reconciled === false && (row.evidence === "attached" || row.reference) ? <MatchPayment paymentId={row.id} /> : null}
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={8} className="px-3 py-12 text-center text-muted-foreground">No transactions recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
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
