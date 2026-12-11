"use client";

import { useState } from "react";
import { RiMore2Fill } from "@remixicon/react";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuGroup,
} from "@/components/ui/dropdown-menu";
import { Button as MenuButton } from "@/components/ui/button";
import type { Booking, BookingStatus } from "@/lib/demo-data";

type BookingAction = {
  label: string;
  status: BookingStatus;
};

const bookingActionsByStatus: Record<BookingStatus, readonly BookingAction[]> = {
  Requested: [{ label: "Decline request", status: "Declined" }],
  Confirmed: [
    { label: "Mark complete", status: "Completed" },
    { label: "Cancel booking", status: "Cancelled" },
  ],
  Completed: [],
  Cancelled: [],
  Declined: [],
};

export function BookingActionsMenu({
  booking,
  onStatusChange,
}: {
  booking: Booking;
  onStatusChange: (status: BookingStatus) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const actions = bookingActionsByStatus[booking.status];

  if (actions.length === 0) return null;

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger
        render={<MenuButton variant="ghost" size="icon-sm" aria-label={`More actions for ${booking.customer}`} />}
      >
        <RiMore2Fill aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label={`Booking actions for ${booking.customer}`}><DropdownMenuGroup>
        {actions.map((action) => (
          <DropdownMenuItem
            key={action.status}
            onClick={() => {
              setIsOpen(false);
              onStatusChange(action.status);
            }}
            className={action.status === "Cancelled" || action.status === "Declined" ? "text-destructive" : undefined}
          >
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup></DropdownMenuContent>
    </DropdownMenu>
  );
}
