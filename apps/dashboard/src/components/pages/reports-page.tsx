"use client";

import type { WorkspaceFinancialSummary } from "@luna/database";
import { PageHeader } from "@/components/page-header";
import { WorkspaceActivityStats } from "@/components/workspace-activity-stats";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ReportsPage({ summary, month }: { summary?: WorkspaceFinancialSummary; month?: string } = {}) {
  const metrics = summary ? [
    ["Orders booked", summary.bookedRevenueMinor],
    ["Cash collected", summary.cashCollectedMinor],
    ["Direct garment costs", summary.directCogsMinor],
    ["Operating expenses", summary.operatingExpensesMinor],
    ["Owner withdrawals", summary.ownerWithdrawalsMinor],
    ["Net cash movement", summary.netCashFlowMinor],
  ] as const : [];
  const money = new Intl.NumberFormat("en-GH", { style: "currency", currency: summary?.currency ?? "GHS" });
  return (
    <>
      <PageHeader title="Reports" />
      {summary && (
        <section aria-labelledby="financial-report" className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="financial-report" className="text-lg font-semibold">Monthly finances</h2>
            <form action="/reports" className="flex items-center gap-2">
              <Input aria-label="Report month" type="month" name="month" defaultValue={month} required />
              <Button type="submit" variant="outline">Apply</Button>
            </form>
          </div>
          <dl className="grid gap-px border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {metrics.map(([label, value]) => (
              <div key={label} className="grid gap-2 bg-background p-4">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="text-xl font-semibold tabular-nums">{money.format(value / 100)}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-muted-foreground">
            {summary.bookedOrdersCount} orders booked this month · Current unpaid balance: {money.format(summary.accountsReceivableMinor / 100)} · {summary.activeGarmentUnitsCount} garment units in open orders
          </p>
          <section aria-labelledby="fulfilment-report" className="grid gap-2 border-t pt-4">
            <h3 id="fulfilment-report" className="font-medium">Fulfilment</h3>
            <p className="text-sm">{summary.deliveredOrdersCount} orders fully delivered this month</p>
            {summary.deliveredGarmentUnits.length > 0 && (
              <ul className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                {summary.deliveredGarmentUnits.map(({ garmentType, units }) => <li key={garmentType}>{garmentType}: {units}</li>)}
              </ul>
            )}
          </section>
        </section>
      )}
      <section aria-labelledby="inbox-activity" className="grid gap-4">
        <h2 id="inbox-activity" className="text-lg font-semibold">Inbox activity</h2>
        <WorkspaceActivityStats />
      </section>
    </>
  );
}
