"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  RiCalendarLine,
  RiCheckLine,
  RiChat3Line,
  RiNotification3Line,
} from "@remixicon/react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useWorkspaceData } from "@/components/workspace-data-provider";
import { useWorkspaceDemoData } from "@/components/workspace-demo-provider";
import { formatBookingDate, formatBookingTime } from "@/lib/demo-data";

function formatActivityTime(value: string | null): string {
  if (!value) return "No activity yet";
  const elapsedMinutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  if (elapsedMinutes < 1) return "Just now";
  if (elapsedMinutes < 60) return `${elapsedMinutes}m ago`;
  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return `${elapsedHours}h ago`;
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(value));
}

type Notification = {
  id: string;
  category: "messages" | "bookings";
  title: string;
  description: string;
  timestamp: string;
  unread: boolean;
};

function NotificationList({
  items,
  markNotificationRead,
  openNotification,
}: {
  items: Notification[];
  markNotificationRead: (notificationId: string) => void;
  openNotification: (notificationId: string) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
        <span className="flex size-12 items-center justify-center border bg-muted text-muted-foreground">
          <RiNotification3Line aria-hidden className="size-[18px]" />
        </span>
        <p className="text-sm text-muted-foreground">You’re all caught up.</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <ul className="divide-y">
        {items.map((notification) => {
          const Icon = notification.category === "bookings" ? RiCalendarLine : RiChat3Line;
          return (
            <li key={notification.id} className="flex items-start gap-3 px-3 py-3 transition-colors hover:bg-muted/50">
              <button
                type="button"
                className="flex min-w-0 flex-1 items-start gap-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => {
                  markNotificationRead(notification.id);
                  openNotification(notification.id);
                }}
              >
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center border bg-background text-muted-foreground">
                  <Icon aria-hidden className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-3">
                    <span className={`text-sm ${notification.unread ? "font-medium text-foreground" : "text-muted-foreground"}`}>
                      {notification.title}
                    </span>
                    <span className="shrink-0 pt-0.5 text-xs text-muted-foreground">
                      {notification.timestamp}
                    </span>
                  </span>
                  <span className="mt-1 block line-clamp-2 text-xs text-muted-foreground">
                    {notification.description}
                  </span>
                </span>
              </button>
              {notification.unread && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="mt-0.5 shrink-0 text-muted-foreground"
                  aria-label="Mark as read"
                  title="Mark as read"
                  onClick={() => markNotificationRead(notification.id)}
                >
                  <RiCheckLine aria-hidden />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </ScrollArea>
  );
}

export function NotificationMenu() {
  const router = useRouter();
  const { conversations, openConversation, markAllConversationsRead } = useWorkspaceData();
  const {
    bookings,
    readBookingRequestIds,
    markBookingRequestRead,
    markAllBookingNotificationsRead,
  } = useWorkspaceDemoData();
  const [isOpen, setIsOpen] = useState(false);
  const notifications = useMemo<Notification[]>(() => [
    ...conversations
      .filter((conversation) => conversation.preview !== null)
      .slice(0, 5)
      .map((conversation) => ({
        id: `conversation:${conversation.id}`,
        category: "messages" as const,
        title: `${conversation.displayName} sent a message`,
        description: conversation.preview ?? "",
        timestamp: formatActivityTime(conversation.lastMessageAt),
        unread: conversation.unreadCount > 0,
      })),
    ...bookings
      .filter((booking) => booking.status === "Requested")
      .map((booking) => ({
        id: `booking:${booking.id}`,
        category: "bookings" as const,
        title: `${booking.customer} requested a booking`,
        description: `${booking.service} · ${formatBookingDate(booking.date)} at ${formatBookingTime(booking.time)}`,
        timestamp: `${formatBookingDate(booking.date)} · ${formatBookingTime(booking.time)}`,
        unread: !readBookingRequestIds.includes(booking.id),
      })),
  ], [bookings, conversations, readBookingRequestIds]);
  const attentionCount = notifications.filter((notification) => notification.unread).length;
  const messages = notifications.filter((notification) => notification.category === "messages");
  const bookingNotifications = notifications.filter((notification) => notification.category === "bookings");

  function markNotificationRead(notificationId: string) {
    if (notificationId.startsWith("conversation:")) {
      void openConversation(notificationId.slice("conversation:".length));
    } else if (notificationId.startsWith("booking:")) {
      markBookingRequestRead(notificationId.slice("booking:".length));
    }
  }

  async function markAllRead() {
    await markAllConversationsRead();
    markAllBookingNotificationsRead();
  }

  function openNotification(notificationId: string) {
    setIsOpen(false);
    if (notificationId.startsWith("booking:")) {
      router.push("/bookings");
      return;
    }
    router.push("/inbox");
  }

  return (
    <Popover modal={false} open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={attentionCount ? `Notifications, ${attentionCount} unread` : "Notifications"}
          />
        }
      >
        <RiNotification3Line aria-hidden />
        {attentionCount > 0 && <span aria-hidden className="absolute end-1 top-1 size-1.5 rounded-full bg-primary" />}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={10}
        className="h-[min(535px,calc(100dvh-1.5rem))] w-[min(400px,calc(100vw-1rem))] overflow-hidden p-0"
      >
        <PopoverTitle className="sr-only">Notifications</PopoverTitle>
        <PopoverDescription className="sr-only">Messages and booking requests for your workspace.</PopoverDescription>
        <Tabs defaultValue="all" className="flex h-full flex-col gap-0">
          <TabsList aria-label="Notification types" variant="line" className="h-12 w-full shrink-0 justify-start gap-1 border-b px-2 py-2">
            <TabsTrigger value="all" className="px-3">All</TabsTrigger>
            <TabsTrigger value="messages" className="px-3">Messages</TabsTrigger>
            <TabsTrigger value="bookings" className="px-3">Bookings</TabsTrigger>
          </TabsList>
          <TabsContent value="all" className="m-0 min-h-0 flex-1">
            <NotificationList items={notifications} markNotificationRead={markNotificationRead} openNotification={openNotification} />
          </TabsContent>
          <TabsContent value="messages" className="m-0 min-h-0 flex-1">
            <NotificationList items={messages} markNotificationRead={markNotificationRead} openNotification={openNotification} />
          </TabsContent>
          <TabsContent value="bookings" className="m-0 min-h-0 flex-1">
            <NotificationList items={bookingNotifications} markNotificationRead={markNotificationRead} openNotification={openNotification} />
          </TabsContent>
          <div className="flex h-12 shrink-0 items-center justify-center border-t">
            <Button
              variant="secondary"
              className="bg-transparent"
              disabled={attentionCount === 0}
              onClick={() => void markAllRead()}
            >
              Mark all as read
            </Button>
          </div>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}
