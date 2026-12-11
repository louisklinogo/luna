"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import type {
  ConversationMessageRecord,
  ConversationSummaryRecord,
  WorkspaceInboxMetricsRecord,
} from "@luna/database";
import {
  getConversationMessagesAction,
  getWorkspaceInboxSnapshotAction,
  markAllConversationsReadAction,
} from "@/app/crm-actions";

interface WorkspaceDataState {
  workspaceName: string;
  conversations: ConversationSummaryRecord[];
  metrics: WorkspaceInboxMetricsRecord;
  selectedConversationId: string | null;
  selectedMessages: ConversationMessageRecord[];
  isLoadingMessages: boolean;
  isRefreshing: boolean;
  hasMessageError: boolean;
  hasRefreshError: boolean;
  unreadMessageCount: number;
  openConversation: (id: string) => Promise<void>;
  refreshWorkspaceData: () => Promise<void>;
  markAllConversationsRead: () => Promise<void>;
}

interface WorkspaceInboxSnapshot {
  conversations: ConversationSummaryRecord[];
  metrics: WorkspaceInboxMetricsRecord;
}

const WorkspaceDataContext = createContext<WorkspaceDataState | null>(null);

export function WorkspaceDataProvider({
  children,
  workspaceName,
  initialConversations,
  initialMetrics,
}: {
  children: ReactNode;
  workspaceName: string;
  initialConversations: ConversationSummaryRecord[];
  initialMetrics: WorkspaceInboxMetricsRecord;
}) {
  const [snapshot, setSnapshot] = useState<WorkspaceInboxSnapshot>({
    conversations: initialConversations,
    metrics: initialMetrics,
  });
  const { conversations, metrics } = snapshot;
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [selectedMessages, setSelectedMessages] = useState<ConversationMessageRecord[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasMessageError, setHasMessageError] = useState(false);
  const [hasRefreshError, setHasRefreshError] = useState(false);
  const selectedConversationRef = useRef<string | null>(null);

  const openConversation = useCallback(async (id: string) => {
    selectedConversationRef.current = id;
    setSelectedConversationId(id);
    setSelectedMessages([]);
    setIsLoadingMessages(true);
    setHasMessageError(false);

    try {
      const result = await getConversationMessagesAction(id);
      if (selectedConversationRef.current !== id) return;

      if (!result) {
        setHasMessageError(true);
        return;
      }

      setSelectedMessages(result.messages);
      setSnapshot((current) => {
        const previousUnreadCount = current.conversations.find((conversation) => conversation.id === id)?.unreadCount ?? 0;
        return {
          conversations: current.conversations.map((conversation) =>
            conversation.id === id ? { ...conversation, unreadCount: result.unreadCount } : conversation,
          ),
          metrics: {
            ...current.metrics,
            unreadMessageCount: Math.max(0, current.metrics.unreadMessageCount - previousUnreadCount + result.unreadCount),
          },
        };
      });
    } catch {
      if (selectedConversationRef.current === id) setHasMessageError(true);
    } finally {
      if (selectedConversationRef.current === id) setIsLoadingMessages(false);
    }
  }, []);

  const refreshWorkspaceData = useCallback(async () => {
    setIsRefreshing(true);
    setHasRefreshError(false);
    try {
      const snapshot = await getWorkspaceInboxSnapshotAction();
      setSnapshot(snapshot);
    } catch {
      setHasRefreshError(true);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const markAllConversationsRead = useCallback(async () => {
    await markAllConversationsReadAction();
    setSnapshot((current) => ({
      conversations: current.conversations.map((conversation) => ({ ...conversation, unreadCount: 0 })),
      metrics: { ...current.metrics, unreadMessageCount: 0 },
    }));
  }, []);

  const unreadMessageCount = metrics.unreadMessageCount;
  const value = useMemo(() => ({
    workspaceName,
    conversations,
    metrics,
    selectedConversationId,
    selectedMessages,
    isLoadingMessages,
    isRefreshing,
    hasMessageError,
    hasRefreshError,
    unreadMessageCount,
    openConversation,
    refreshWorkspaceData,
    markAllConversationsRead,
  }), [
    workspaceName,
    conversations,
    metrics,
    selectedConversationId,
    selectedMessages,
    isLoadingMessages,
    isRefreshing,
    hasMessageError,
    hasRefreshError,
    unreadMessageCount,
    openConversation,
    refreshWorkspaceData,
    markAllConversationsRead,
  ]);

  return <WorkspaceDataContext.Provider value={value}>{children}</WorkspaceDataContext.Provider>;
}

export function useWorkspaceData(): WorkspaceDataState {
  const state = useContext(WorkspaceDataContext);
  if (!state) throw new Error("WorkspaceDataProvider is missing from the workspace layout.");
  return state;
}
