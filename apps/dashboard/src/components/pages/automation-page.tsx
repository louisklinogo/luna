"use client";

import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/page-header";
import { demoAutomationPresets } from "@/lib/demo-data";

export function AutomationPage() {
  const [enabledById, setEnabledById] = useState(() => Object.fromEntries(demoAutomationPresets.map((preset) => [preset.id, preset.enabled])));

  return (
    <>
      <PageHeader title="Automation" description="Preview preset rules. Switch changes only affect this page." />
      <div className="divide-y divide-border border-y border-border">
        {demoAutomationPresets.map((preset) => (
          <div key={preset.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-4 sm:items-center">
            <div className="min-w-0">
              <h2 className="text-sm font-medium text-foreground">{preset.name}</h2>
              <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-2 text-sm sm:grid-cols-[4rem_1fr]">
                <dt className="text-muted-foreground">When</dt>
                <dd className="text-muted-foreground">{preset.trigger}</dd>
                <dt className="text-muted-foreground">Then</dt>
                <dd className="text-muted-foreground">{preset.action}</dd>
              </dl>
            </div>
            <Switch
              checked={Boolean(enabledById[preset.id])}
              onCheckedChange={(isSelected) => setEnabledById((current) => ({ ...current, [preset.id]: isSelected }))}
              aria-label={`${enabledById[preset.id] ? "Disable" : "Enable"} ${preset.name}`}
            />
          </div>
        ))}
      </div>
    </>
  );
}
