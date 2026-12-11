"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useWorkspaceData } from "@/components/workspace-data-provider";

export function WorkspaceActivityStats() {
  const { metrics } = useWorkspaceData();
  const stats = [
    { label: "Contacts", value: metrics.contactCount },
    { label: "Active conversations", value: metrics.activeConversationCount },
    { label: "Unread messages", value: metrics.unreadMessageCount },
    { label: "New conversations · 7 days", value: metrics.recentConversationCount },
  ];

  return (
    <section aria-label="Workspace activity" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {stats.map((stat) => (
        <Card key={stat.label} size="sm" className="gap-2">
          <CardHeader>
            <CardTitle className="text-xs font-medium text-muted-foreground">{stat.label}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-medium tabular-nums tracking-tight">{stat.value.toLocaleString()}</p>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
