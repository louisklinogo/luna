"use client";

import { useMemo, useState } from "react";
import { RiArrowLeftSLine, RiArrowRightSLine, RiCheckLine, RiTimeLine } from "@remixicon/react";
import { InitialsAvatar, FilterGroup, FilterOption, statusColorClassName } from "@/components/workspace-controls";
import { Button } from "@/components/workspace-button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Button as UiButton } from "@/components/ui/button";
import { BookingActionsMenu } from "@/components/booking-actions-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { NewBookingDialog } from "@/components/new-booking-dialog";
import { PageHeader } from "@/components/page-header";
import { RecordStatusChip, recordStatusColors } from "@/components/record-status-chip";
import { useWorkspaceDemoData } from "@/components/workspace-demo-provider";
import { formatBookingDate, formatBookingTime, getLocalDateKey, type Booking, type BookingStatus } from "@/lib/demo-data";
import { cx } from "@/utils/cx";

type BookingFilter = "all" | "requested" | "confirmed";
type BookingView = "month" | "week" | "list";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function BookingsPage() {
  const { bookings, updateBookingStatus } = useWorkspaceDemoData();
  const [filter, setFilter] = useState<BookingFilter>("all");
  const [view, setView] = useState<BookingView>("month");
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  const visibleBookings = useMemo(() => bookings
    .filter((booking) => filter === "all" || booking.status.toLocaleLowerCase() === filter)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)), [bookings, filter]);

  const selectedBooking = visibleBookings.find((booking) => booking.id === selectedBookingId);

  // Week days for Week view
  const weekDays = useMemo(() => getWeekDays(anchorDate), [anchorDate]);
  // Month grid days for Month view (6 weeks × 7 days)
  const monthGridDays = useMemo(() => getMonthGridDays(anchorDate), [anchorDate]);

  function shiftAnchor(amount: number) {
    setAnchorDate((current) => {
      const next = new Date(current);
      if (view === "month") {
        next.setMonth(next.getMonth() + amount);
      } else if (view === "week") {
        next.setDate(next.getDate() + amount * 7);
      } else {
        next.setMonth(next.getMonth() + amount);
      }
      return next;
    });
    setSelectedBookingId(null);
  }

  function updateAndClose(booking: Booking, status: BookingStatus) {
    updateBookingStatus(booking.id, status);
    setSelectedBookingId(null);
  }

  const navigatorLabel = view === "week"
    ? formatWeekRange(weekDays)
    : formatMonthYear(anchorDate);

  return (
    <>
      <div className="sticky -top-5 z-10 -mx-5 -mt-5 flex flex-col gap-6 border-b border-border bg-background px-5 pb-2 pt-5 md:-top-8 md:-mx-8 md:-mt-8 md:px-8 md:pt-8">
        <PageHeader title="Bookings" description="Calendar preview. Changes stay in this browser session." action={<NewBookingDialog />} />

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <FilterGroup
                aria-label="Bookings layout"
                selectedKeys={new Set([view])}
                onSelectionChange={(keys) => {
                  const key = [...keys][0];
                  if (key === "month" || key === "week" || key === "list") setView(key);
                }}
                className="w-fit"
              >
                <FilterOption id="month">Month</FilterOption>
                <FilterOption id="week">Week</FilterOption>
                <FilterOption id="list">List</FilterOption>
              </FilterGroup>

              <FilterGroup
                aria-label="Filter bookings by status"
                selectedKeys={new Set([filter])}
                onSelectionChange={(keys) => {
                  const key = [...keys][0];
                  if (key === "all" || key === "requested" || key === "confirmed") setFilter(key);
                }}
                className="w-fit"
              >
                <FilterOption id="all">All</FilterOption>
                <FilterOption id="requested">Requests</FilterOption>
                <FilterOption id="confirmed">Confirmed</FilterOption>
              </FilterGroup>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="small"
                onClick={() => {
                  setAnchorDate(new Date());
                  setSelectedBookingId(null);
                }}
              >
                Today
              </Button>

              <ButtonGroup aria-label="Calendar navigation">
                <UiButton variant="outline" size="icon-sm" aria-label="Previous" onClick={() => shiftAnchor(-1)}><RiArrowLeftSLine aria-hidden /></UiButton>
                <div className="flex min-w-[130px] items-center justify-center px-3 text-sm font-medium font-medium text-foreground">
                  {navigatorLabel}
                </div>
                <UiButton variant="outline" size="icon-sm" aria-label="Next" onClick={() => shiftAnchor(1)}><RiArrowRightSLine aria-hidden /></UiButton>
              </ButtonGroup>
            </div>
          </div>
        </div>

        {view === "month" && (
          <div className="grid grid-cols-7 px-3 text-center">
            {WEEKDAY_LABELS.map((day) => (
              <span key={day} className="text-xs font-medium text-muted-foreground">
                {day}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Main Calendar View Area */}
      {view === "month" ? (
        <MonthCalendar
          anchorDate={anchorDate}
          days={monthGridDays}
          bookings={visibleBookings}
          selectedBookingId={selectedBookingId}
          onSelectBooking={setSelectedBookingId}
        />
      ) : view === "week" ? (
        <WeekCalendar
          days={weekDays}
          bookings={visibleBookings}
          selectedBookingId={selectedBookingId}
          onSelectBooking={setSelectedBookingId}
        />
      ) : (
        <BookingList bookings={visibleBookings} onStatusChange={updateBookingStatus} onSelectBooking={setSelectedBookingId} />
      )}

      {/* Selected Booking Drawer / Details Panel */}
      {selectedBooking && (
        <SelectedBooking
          booking={selectedBooking}
          onClose={() => setSelectedBookingId(null)}
          onStatusChange={(status) => updateAndClose(selectedBooking, status)}
        />
      )}

    </>
  );
}


function MonthCalendar({
  anchorDate,
  days,
  bookings,
  selectedBookingId,
  onSelectBooking,
}: {
  anchorDate: Date;
  days: Date[];
  bookings: Booking[];
  selectedBookingId: string | null;
  onSelectBooking: (id: string) => void;
}) {
  const currentMonth = anchorDate.getMonth();
  const todayKey = getLocalDateKey();

  return (
    <div className="grid flex-none grid-cols-7 rounded-none border border-border bg-border gap-px">
      {days.map((date) => {
        const dateKey = getLocalDateKey(date);
        const isCurrentMonth = date.getMonth() === currentMonth;
        const isToday = dateKey === todayKey;
        const dayBookings = bookings.filter((b) => b.date === dateKey);

        return (
          <div
            key={dateKey}
            className={cx(
              "relative flex min-h-20 min-w-0 flex-col justify-between p-1.5 sm:min-h-32 sm:p-2.5",
              isCurrentMonth
                ? "bg-card"
                : "bg-muted/70",
            )}
          >
            <div className="flex items-center justify-between">
              <span
                className={cx(
                  "inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                  isToday
                    ? "bg-primary font-bold text-primary-foreground"
                    : isCurrentMonth
                      ? "text-foreground"
                      : "text-muted-foreground",
                )}
              >
                {date.getDate()}
              </span>
            </div>

            <div className="mt-1 flex flex-1 flex-col justify-end gap-1 overflow-hidden">
              {dayBookings.slice(0, 3).map((booking) => (
                <CalendarEventPill
                  key={booking.id}
                  booking={booking}
                  isSelected={selectedBookingId === booking.id}
                  onClick={() => onSelectBooking(booking.id)}
                />
              ))}

              {dayBookings.length > 3 && (
                <span className="text-center text-xs font-medium text-muted-foreground sm:text-start">
                  +{dayBookings.length - 3}<span className="sr-only sm:not-sr-only"> more</span>
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}


function CalendarEventPill({
  booking,
  isSelected,
  onClick,
}: {
  booking: Booking;
  isSelected: boolean;
  onClick: () => void;
}) {
  const time = formatBookingTime(booking.time);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${booking.customer}, ${time}, ${booking.status}`}
      aria-pressed={isSelected}
      className={cx(
        "flex h-4 w-full items-center justify-center gap-1.5 border text-start transition-colors focus-visible:outline-ring sm:h-auto sm:justify-between sm:px-2 sm:py-1",
        statusColorClassName(recordStatusColors[booking.status]),
        isSelected && "border-primary ring-1 ring-ring",
      )}
    >
      <span aria-hidden className="hidden truncate text-xs font-semibold sm:block">
        {booking.customer}
      </span>
      <span aria-hidden className="hidden shrink-0 text-xs tabular-nums opacity-85 sm:block">
        {time}
      </span>
      <span className="sr-only">{booking.customer}, {time}</span>
    </button>
  );
}


function WeekCalendar({
  days,
  bookings,
  selectedBookingId,
  onSelectBooking,
}: {
  days: Date[];
  bookings: Booking[];
  selectedBookingId: string | null;
  onSelectBooking: (id: string) => void;
}) {
  const todayKey = getLocalDateKey();

  return (
    <div className="overflow-x-auto rounded-none border border-border bg-card">
      <div className="grid min-w-[840px] grid-cols-7 divide-x divide-border">
        {days.map((day) => {
          const dateKey = getLocalDateKey(day);
          const dayBookings = bookings.filter((booking) => booking.date === dateKey);
          const isToday = dateKey === todayKey;

          return (
            <section key={dateKey} className="flex min-h-[380px] flex-col">
              <header className={cx("flex items-center justify-between border-b border-border px-3 py-3", isToday && "bg-muted")}>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{formatWeekday(day)}</p>
                  <p className="text-sm font-medium font-semibold text-foreground">{formatMonthDay(day)}</p>
                </div>
                {isToday && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-white">
                    Today
                  </span>
                )}
              </header>

              <div className="flex flex-1 flex-col gap-2 p-2.5">
                {dayBookings.map((booking) => (
                  <button
                    key={booking.id}
                    type="button"
                    onClick={() => onSelectBooking(booking.id)}
                    className={cx(
                      "flex flex-col gap-1.5 rounded-none border border-border p-2.5 text-start transition-colors cursor-pointer",
                      "bg-muted hover:bg-accent",
                      selectedBookingId === booking.id && "border-ring bg-accent ring-1 ring-ring",
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-foreground">{booking.customer}</span>
                      <RecordStatusChip status={booking.status} />
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{booking.service}</p>
                    <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground tabular-nums">
                      <RiTimeLine className="size-3.5" aria-hidden />
                      <span>{formatBookingTime(booking.time)}</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function BookingList({
  bookings,
  onStatusChange,
  onSelectBooking,
}: {
  bookings: Booking[];
  onStatusChange: (id: string, status: BookingStatus) => void;
  onSelectBooking: (id: string) => void;
}) {
  if (bookings.length === 0) {
    return <p className="border bg-card p-6 text-center text-sm text-muted-foreground">No bookings match this filter.</p>;
  }

  return (
    <div className="border bg-card">
    <Table aria-label="Bookings" className="min-w-[620px]">
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Customer</TableHead>
          <TableHead scope="col">Appointment</TableHead>
          <TableHead scope="col">Date and time</TableHead>
          <TableHead scope="col">Status</TableHead>
          <TableHead scope="col">Action</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {bookings.map((booking) => (
          <TableRow key={booking.id} id={booking.id} className="transition-colors hover:bg-muted">
            <TableCell>
              <div className="flex min-w-0 items-center gap-2.5">
                <InitialsAvatar size="sm" initials={booking.initials} />
                <span className="truncate text-sm font-medium text-foreground">{booking.customer}</span>
              </div>
            </TableCell>
            <TableCell>
              <span className="text-sm font-medium text-foreground">{booking.service}</span>
            </TableCell>
            <TableCell>
              <div>
                <p className="text-sm font-medium text-foreground">{formatBookingDate(booking.date)}</p>
                <p className="text-xs text-muted-foreground">{formatBookingTime(booking.time)}</p>
              </div>
            </TableCell>
            <TableCell><RecordStatusChip status={booking.status} /></TableCell>
            <TableCell>
              {booking.status === "Requested" ? (
                <div className="flex items-center gap-1">
                  <Button variant="primary" size="small" leadingIcon={RiCheckLine} onClick={() => onStatusChange(booking.id, "Confirmed")}>
                    Confirm
                  </Button>
                  <BookingActionsMenu booking={booking} onStatusChange={(status) => onStatusChange(booking.id, status)} />
                </div>
              ) : booking.status === "Confirmed" ? (
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="small" onClick={() => onStatusChange(booking.id, "Completed")}>
                    Mark complete
                  </Button>
                  <BookingActionsMenu booking={booking} onStatusChange={(status) => onStatusChange(booking.id, status)} />
                </div>
              ) : (
                <Button variant="ghost" size="small" onClick={() => onSelectBooking(booking.id)}>
                  View
                </Button>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    </div>
  );
}

/* -------------------------------------------------------------------------
 * Selected Booking Inspector
 * ----------------------------------------------------------------------- */

function SelectedBooking({
  booking,
  onClose,
  onStatusChange,
}: {
  booking: Booking;
  onClose: () => void;
  onStatusChange: (status: BookingStatus) => void;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-none border border-border bg-card p-4 sm:flex-row sm:items-center">
      <InitialsAvatar size="md" initials={booking.initials} />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-muted-foreground">APPOINTMENT DETAILS</p>
        <p className="truncate text-sm font-medium font-semibold text-foreground">{booking.customer} · {booking.service}</p>
        <p className="text-sm text-muted-foreground">{formatBookingDate(booking.date)} at {formatBookingTime(booking.time)}</p>
      </div>
      <RecordStatusChip status={booking.status} />
      <div className="flex shrink-0 items-center gap-2">
        {booking.status === "Requested" && <Button variant="primary" size="small" leadingIcon={RiCheckLine} onClick={() => onStatusChange("Confirmed")}>Confirm booking</Button>}
        {booking.status === "Confirmed" && <Button variant="secondary" size="small" onClick={() => onStatusChange("Completed")}>Mark complete</Button>}
        <BookingActionsMenu booking={booking} onStatusChange={onStatusChange} />
        <Button variant="secondary" size="small" onClick={onClose}>Close</Button>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------
 * Date Calculation Helpers
 * ----------------------------------------------------------------------- */

function getMonthGridDays(anchor: Date): Date[] {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();

  // First day of target month
  const firstOfMonth = new Date(year, month, 1);
  // Starting Sunday of the grid
  const startDay = new Date(firstOfMonth);
  startDay.setDate(firstOfMonth.getDate() - firstOfMonth.getDay());

  // Return exactly 42 days (6 weeks)
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(startDay);
    day.setDate(startDay.getDate() + index);
    return day;
  });
}

function getWeekDays(anchor: Date): Date[] {
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  start.setDate(start.getDate() - start.getDay()); // Sunday-start for consistency
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

function formatWeekday(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date);
}

function formatMonthDay(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function formatMonthYear(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(date);
}

function formatWeekRange(days: Date[]): string {
  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) return "This week";

  if (first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear()) {
    const month = new Intl.DateTimeFormat(undefined, { month: "short" }).format(first);
    return `${month} ${first.getDate()} - ${last.getDate()}, ${last.getFullYear()}`;
  }
  return `${formatMonthDay(first)} - ${formatMonthDay(last)}, ${last.getFullYear()}`;
}
