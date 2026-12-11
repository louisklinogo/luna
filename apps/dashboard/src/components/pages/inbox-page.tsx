"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  RiCheckLine,
  RiCloseLine,
  RiRefreshLine,
  RiSearchLine,
  RiSendPlane2Fill,
} from "@remixicon/react";
import type { ConversationSummaryRecord, PendingActionRecord } from "@luna/database";
import { resolvePendingActionAction, sendWhatsAppReplyAction } from "@/app/cimantikos-actions";
import { InitialsAvatar, StatusBadge, FilterGroup, FilterOption } from "@/components/workspace-controls";
import { Button } from "@/components/workspace-button";
import { InputBase } from "@/components/workspace-fields";
import { PageHeader } from "@/components/page-header";
import { RecordStatusChip } from "@/components/record-status-chip";
import { useWorkspaceData } from "@/components/workspace-data-provider";
import { cx } from "@/utils/cx";

type InboxFilter = "all" | "unread" | "waiting";

const statusLabels = { open: "Open", waiting: "Waiting", closed: "Closed" } as const;

function initialsFor(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
}

function formatConversationTime(value: string | null): string {
  if (!value) return "No activity";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

function formatMessageTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

export function InboxPage({
  whatsappStatus,
  pendingActions = [],
}: {
  whatsappStatus?: "disconnected" | "connecting" | "pairing" | "connected" | "error";
  pendingActions?: PendingActionRecord[];
}) {
  const router = useRouter();
  const {
    conversations,
    selectedConversationId,
    selectedMessages,
    isLoadingMessages,
    isRefreshing,
    hasMessageError,
    hasRefreshError,
    openConversation,
    refreshWorkspaceData,
  } = useWorkspaceData();
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [query, setQuery] = useState("");
  const [replyText, setReplyText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [resolvingActionId, setResolvingActionId] = useState<string | null>(null);

  const selected = conversations.find((thread) => thread.id === selectedConversationId);
  const activePendingActions = pendingActions.filter((action) => action.status === "pending");

  const visibleThreads = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return conversations.filter((thread) => {
      const matchesFilter = filter === "all"
        || (filter === "unread" ? thread.unreadCount > 0 : thread.status === "waiting");
      const searchable = `${thread.displayName} ${thread.phone ?? ""} ${thread.preview ?? ""} ${thread.labels.join(" ")}`.toLocaleLowerCase();
      return matchesFilter && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
  }, [conversations, filter, query]);

  async function handleSendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !replyText.trim() || isSending) return;
    setIsSending(true);
    setSendError(null);
    const result = await sendWhatsAppReplyAction({
      conversationId: selected.id,
      body: replyText,
    });
    setIsSending(false);
    if (!result.ok) {
      setSendError(result.error);
      return;
    }
    setReplyText("");
    await Promise.all([openConversation(selected.id), refreshWorkspaceData()]);
  }

  async function handleResolveAction(actionId: string, actionKind: string, decision: "confirm" | "reject") {
    setResolvingActionId(actionId);
    const result = await resolvePendingActionAction(actionId, decision, actionKind);
    setResolvingActionId(null);
    if (!result.ok) {
      setSendError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <>
      <PageHeader
        title="Inbox"
        action={(
          <div className="flex items-center gap-2">
            {whatsappStatus && (
              <StatusBadge variant="caption" color={whatsappStatus === "connected" ? "lime" : "neutral"}>
                WhatsApp: {whatsappStatus}
              </StatusBadge>
            )}
            <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} disabled={isRefreshing} onClick={() => void refreshWorkspaceData()}>
              {isRefreshing ? "Refreshing" : "Refresh"}
            </Button>
          </div>
        )}
      />

      {hasRefreshError && <p role="alert" className="text-sm text-destructive">Could not refresh conversations. Please try again.</p>}
      {sendError && <p role="alert" className="text-sm text-destructive">{sendError}</p>}

      {activePendingActions.length > 0 && (
        <section className="grid gap-3" aria-labelledby="pending-inbox-changes">
          <h2 id="pending-inbox-changes" className="text-lg font-semibold text-foreground">
            Changes to review ({activePendingActions.length})
          </h2>
          <div className="divide-y divide-border rounded-none border border-border">
            {activePendingActions.map((action) => (
              <div
                key={action.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <p className="min-w-0 wrap-break-word text-sm font-medium text-foreground">{action.summary}</p>
                <div className="ms-auto flex gap-2">
                  <Button
                    size="small"
                    variant="secondary"
                    leadingIcon={RiCloseLine}
                    disabled={resolvingActionId === action.id}
                    onClick={() => void handleResolveAction(action.id, action.actionKind, "reject")}
                  >
                    Reject
                  </Button>
                  <Button
                    size="small"
                    leadingIcon={RiCheckLine}
                    disabled={resolvingActionId === action.id}
                    onClick={() => void handleResolveAction(action.id, action.actionKind, "confirm")}
                  >
                    Confirm change
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid min-w-0 overflow-hidden border bg-card lg:min-h-[640px] lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className={cx("flex min-w-0 flex-col lg:border-e", selected && "border-b lg:border-b-0")}>
          <div className="flex flex-col gap-3 p-3">
            <InputBase
              aria-label="Search conversations"
              placeholder="Search conversations"
              leadingIcon={RiSearchLine}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <FilterGroup
              aria-label="Conversation filter"
              selectedKeys={new Set([filter])}
              onSelectionChange={(keys) => {
                const selectedKey = [...keys][0];
                if (selectedKey === "all" || selectedKey === "unread" || selectedKey === "waiting") setFilter(selectedKey);
              }}
              className="w-full"
            >
              <FilterOption id="all">All</FilterOption>
              <FilterOption id="unread">Unread</FilterOption>
              <FilterOption id="waiting">Waiting</FilterOption>
            </FilterGroup>
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-muted-foreground">Conversations</span>
              <StatusBadge color="neutral" variant="caption">{conversations.length}</StatusBadge>
            </div>
          </div>
          <div>
            {visibleThreads.map((thread) => (
              <ThreadListItem
                key={thread.id}
                thread={thread}
                selected={thread.id === selected?.id}
                onSelect={() => void openConversation(thread.id)}
              />
            ))}
            {visibleThreads.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                {conversations.length === 0 ? "No conversations yet." : "No matching conversations."}
              </p>
            )}
          </div>
        </aside>

        {selected ? (
          <section className="flex min-h-80 min-w-0 flex-col">
            <header className="flex items-center gap-3 border-b border-border px-4 py-3">
              <InitialsAvatar size="sm" initials={initialsFor(selected.displayName)} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{selected.displayName}</p>
                <p className="truncate text-xs text-muted-foreground">{selected.phone ?? "WhatsApp contact"}</p>
              </div>
              <RecordStatusChip status={statusLabels[selected.status]} />
            </header>
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
              {isLoadingMessages && <p role="status" className="text-sm text-muted-foreground">Loading conversation…</p>}
              {hasMessageError && <p role="alert" className="text-sm text-destructive">This conversation could not be loaded. Refresh the inbox and try again.</p>}
              {!isLoadingMessages && !hasMessageError && selectedMessages.length === 0 && (
                <p className="text-sm text-muted-foreground">No messages are recorded in this conversation.</p>
              )}
              {selectedMessages.map((message) => (
                <div key={message.id} className={cx("flex", message.sender === "team" ? "justify-end" : "justify-start")}>
                  <div className={cx(
                    "max-w-[min(80%,520px)] border px-3 py-2",
                    message.sender === "team" ? "bg-muted" : "bg-background",
                  )}>
                    <p className="whitespace-pre-wrap text-sm text-foreground">{message.body}</p>
                    <time dateTime={message.sentAt} className="mt-1 block text-end text-xs text-muted-foreground">{formatMessageTime(message.sentAt)}</time>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleSendReply} className="mt-auto flex items-center gap-2 border-t border-border p-3">
              <InputBase
                aria-label="WhatsApp reply"
                placeholder={
                  whatsappStatus === "connected"
                    ? "Reply on WhatsApp…"
                    : "Write a reply…"
                }
                value={replyText}
                onChange={(event) => setReplyText(event.target.value)}
                fieldClassName="flex-1"
              />
              <Button
                type="submit"
                leadingIcon={RiSendPlane2Fill}
                disabled={isSending || !replyText.trim()}
              >
                {isSending ? "Sending…" : "Send"}
              </Button>
            </form>
          </section>
        ) : (
          <div className="hidden min-h-[480px] items-center justify-center bg-muted/30 p-6 text-center text-sm text-muted-foreground lg:flex">
            {conversations.length > 0 ? "Select a conversation." : "Customer messages appear here."}
          </div>
        )}
      </div>
    </>
  );
}

function ThreadListItem({
  thread,
  selected,
  onSelect,
}: {
  thread: ConversationSummaryRecord;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cx(
        "flex w-full items-start gap-3 border-t border-border px-3 py-3 text-start transition-colors hover:bg-accent",
        "outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected ? "bg-accent" : "bg-transparent",
      )}
    >
      <InitialsAvatar size="sm" initials={initialsFor(thread.displayName)} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-medium text-foreground">{thread.displayName}</span>
          <span className="shrink-0 text-xs text-muted-foreground">{formatConversationTime(thread.lastMessageAt)}</span>
        </span>
        <span className="mt-1 block truncate text-sm text-muted-foreground">{thread.preview ?? "No messages recorded"}</span>
        <span className="mt-1 flex items-center gap-2">
          <RecordStatusChip status={statusLabels[thread.status]} />
          {thread.unreadCount > 0 && <StatusBadge color="blue" variant="caption">{thread.unreadCount} unread</StatusBadge>}
        </span>
      </span>
    </button>
  );
}
