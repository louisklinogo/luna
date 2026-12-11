"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { RiArrowRightUpLine, RiSearchLine } from "@remixicon/react";
import type { ConversationSummaryRecord } from "@luna/database";
import { WorkspaceDataTable } from "@/components/workspace-data-table";
import { InitialsAvatar, StatusBadge, FilterGroup, FilterOption } from "@/components/workspace-controls";
import { Button } from "@/components/workspace-button";
import { InputBase } from "@/components/workspace-fields";
import { RecordStatusChip } from "@/components/record-status-chip";
import { useWorkspaceData } from "@/components/workspace-data-provider";

type ConversationFilter = "all" | "unread";

const statusLabels = { open: "Open", waiting: "Waiting", closed: "Closed" } as const;

function initialsFor(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
}

function formatUpdatedAt(value: string | null): string {
  if (!value) return "No activity";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

export function ConversationTable() {
  const router = useRouter();
  const { conversations, openConversation } = useWorkspaceData();
  const [filter, setFilter] = useState<ConversationFilter>("all");
  const [query, setQuery] = useState("");
  const unreadCount = conversations.filter((conversation) => conversation.unreadCount > 0).length;
  const visibleConversations = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return conversations.filter((conversation) => {
      const matchesFilter = filter === "all" || conversation.unreadCount > 0;
      const searchable = `${conversation.displayName} ${conversation.phone ?? ""} ${conversation.preview ?? ""} ${conversation.labels.join(" ")}`.toLocaleLowerCase();
      return matchesFilter && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
  }, [conversations, filter, query]);

  const columns = useMemo<ColumnDef<ConversationSummaryRecord, unknown>[]>(() => [
    {
      accessorKey: "displayName",
      header: "Customer",
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="relative shrink-0">
            <InitialsAvatar size="sm" initials={initialsFor(row.original.displayName)} />
            {row.original.unreadCount > 0 && (
              <span aria-label={`${row.original.unreadCount} unread messages`} className="absolute -end-0.5 -top-0.5 size-2.5 rounded-full border-2 border-card bg-primary" />
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-foreground">{row.original.displayName}</span>
            {row.original.phone && <span className="block truncate text-xs text-muted-foreground">{row.original.phone}</span>}
          </span>
        </div>
      ),
    },
    {
      accessorKey: "preview",
      header: "Latest message",
      cell: ({ row }) => (
        <p className={row.original.unreadCount > 0 ? "max-w-[300px] truncate text-sm font-medium text-foreground" : "max-w-[300px] truncate text-sm text-muted-foreground"}>
          {row.original.preview ?? "No messages recorded"}
        </p>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <RecordStatusChip status={statusLabels[row.original.status]} />,
    },
    {
      accessorKey: "lastMessageAt",
      header: "Updated",
      cell: ({ row }) => <time dateTime={row.original.lastMessageAt ?? undefined} className="whitespace-nowrap text-sm text-muted-foreground">{formatUpdatedAt(row.original.lastMessageAt)}</time>,
    },
    {
      id: "actions",
      enableSorting: false,
      header: "",
      cell: ({ row }) => (
        <Button
          variant="secondary"
          size="small"
          trailingIcon={RiArrowRightUpLine}
          onClick={() => {
            void openConversation(row.original.id);
            router.push("/inbox");
          }}
        >
          Open
        </Button>
      ),
    },
  ], [openConversation, router]);

  const toolbar = (
    <>
      <FilterGroup
        aria-label="Filter recent conversations"
        selectedKeys={new Set([filter])}
        onSelectionChange={(keys) => {
          const key = [...keys][0];
          if (key === "all" || key === "unread") setFilter(key);
        }}
        className="w-fit shrink-0"
      >
        <FilterOption id="all">All</FilterOption>
        <FilterOption id="unread">
          <span className="inline-flex items-center gap-1.5">Unread <StatusBadge color="neutral" variant="caption">{unreadCount}</StatusBadge></span>
        </FilterOption>
      </FilterGroup>
      <InputBase
        aria-label="Search recent conversations"
        placeholder="Search conversations"
        leadingIcon={RiSearchLine}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        fieldClassName="min-w-0 sm:w-[220px] sm:min-w-[180px]"
      />
    </>
  );

  return (
    <WorkspaceDataTable
      ariaLabel="Recent conversations"
      columns={columns}
      data={visibleConversations}
      emptyMessage={conversations.length === 0 ? "No conversations yet. They will appear when a customer messages the connected WhatsApp number." : filter === "unread" ? "No unread conversations match this view." : "No conversations match this search."}
      itemLabel="conversation"
      getRowId={(conversation) => conversation.id}
      toolbar={toolbar}
      pageSize={5}
      minTableWidth="min-w-[790px]"
      columnWidths={{ displayName: "w-[210px]", preview: "w-[260px]", status: "w-[112px]", lastMessageAt: "w-[140px]", actions: "w-[92px]" }}
    />
  );
}
