"use client";

import { useRouter } from "next/navigation";
import { RiChat3Line, RiCheckLine, RiWhatsappLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { BookingActionsMenu } from "@/components/booking-actions-menu";
import { ConversationTable } from "@/components/conversation-table";
import { NewBookingDialog } from "@/components/new-booking-dialog";
import { PageHeader } from "@/components/page-header";
import { RecordStatusChip } from "@/components/record-status-chip";
import { useWorkspaceData } from "@/components/workspace-data-provider";
import { WorkspaceActivityStats } from "@/components/workspace-activity-stats";
import { useWorkspaceDemoData } from "@/components/workspace-demo-provider";
import { formatBookingTime, getLocalDateKey } from "@/lib/demo-data";

export function OverviewPage() {
  const router = useRouter();
  const { bookings, updateBookingStatus } = useWorkspaceDemoData();
  const { conversations, openConversation } = useWorkspaceData();

  const today = getLocalDateKey();
  const todayBookings = bookings
    .filter((booking) => booking.date === today && booking.status !== "Cancelled" && booking.status !== "Declined")
    .sort((a, b) => a.time.localeCompare(b.time));

  return (
    <>
      <PageHeader
        title="Overview"
        action={(
          <>
            <Button variant="outline" size="sm" onClick={() => router.push("/settings")}>
              <RiWhatsappLine aria-hidden />
              WhatsApp settings
            </Button>
            <NewBookingDialog />
          </>
        )}
      />

      <WorkspaceActivityStats />

      <div className="grid min-w-0 items-start gap-6 2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="recent-conversations" className="grid min-w-0 gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="recent-conversations" className="text-base font-semibold tracking-tight">Recent conversations</h2>
            <Button variant="outline" size="sm" onClick={() => router.push("/inbox")}>Open inbox</Button>
          </div>
          {conversations.length > 0 ? <ConversationTable /> : (
            <p className="border px-4 py-5 text-sm text-muted-foreground">
              No conversations yet.
            </p>
          )}
        </section>

        <section aria-labelledby="today-bookings" className="@container grid min-w-0 gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="grid gap-1">
              <h2 id="today-bookings" className="text-base font-semibold tracking-tight">Today’s bookings</h2>
              <p className="text-xs text-muted-foreground">Calendar preview</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => router.push("/bookings")}>View calendar</Button>
          </div>
          {todayBookings.length === 0 ? (
            <p className="border px-4 py-5 text-sm text-muted-foreground">
              No bookings on this calendar today.
            </p>
          ) : (
            <ul className="divide-y border bg-card">
              {todayBookings.map((booking) => {
                const conversation = conversations.find((item) => item.displayName === booking.customer);

                return (
                  <li key={booking.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-2 px-4 py-3 @lg:grid-cols-[auto_minmax(0,1fr)_auto] @lg:items-center">
                    <time dateTime={booking.date + "T" + booking.time} className="whitespace-nowrap text-sm font-medium tabular-nums">
                      {formatBookingTime(booking.time)}
                    </time>
                    <div className="grid min-w-0 gap-1">
                      <p className="wrap-break-word text-sm font-medium">{booking.customer}</p>
                      <p className="wrap-break-word text-xs text-muted-foreground">{booking.service}</p>
                    </div>
                    <div className="col-span-2 flex flex-wrap items-center gap-2 @lg:col-span-1">
                      <RecordStatusChip status={booking.status} />
                      <div className="ms-auto flex flex-wrap items-center gap-2">
                        {booking.status === "Requested" && (
                          <Button variant="outline" size="sm" onClick={() => updateBookingStatus(booking.id, "Confirmed")}>
                            <RiCheckLine aria-hidden />
                            Confirm
                          </Button>
                        )}
                        {conversation && (
                          <Button variant="outline" size="sm" onClick={() => {
                            void openConversation(conversation.id);
                            router.push("/inbox");
                          }}>
                            <RiChat3Line aria-hidden />
                            Open conversation
                          </Button>
                        )}
                        <BookingActionsMenu booking={booking} onStatusChange={(status) => updateBookingStatus(booking.id, status)} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
