"use client";

import { PageHeader } from "@/components/page-header";
import { WorkspaceActivityStats } from "@/components/workspace-activity-stats";

export function ReportsPage() {
  return (
    <>
      <PageHeader title="Reports" />
      <section aria-labelledby="inbox-activity" className="grid gap-4">
        <h2 id="inbox-activity" className="text-lg font-semibold">Inbox activity</h2>
        <WorkspaceActivityStats />
      </section>
      <section className="grid gap-2 border-t border-border pt-5">
        <h2 className="text-lg font-semibold">Weekly reports</h2>
        <p className="text-sm text-muted-foreground">Weekly totals and trends aren’t available yet.</p>
      </section>
    </>
  );
}
