"use client";

import { useState, type FormEvent } from "react";
import { RiAddLine, RiCalendarCheckLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useWorkspaceDemoData } from "@/components/workspace-demo-provider";
import { getLocalDateKey } from "@/lib/demo-data";

export function NewBookingDialog() {
  const { createBooking } = useWorkspaceDemoData();
  const [isOpen, setIsOpen] = useState(false);
  const [customer, setCustomer] = useState("");
  const [service, setService] = useState("");
  const [date, setDate] = useState(getLocalDateKey());
  const [time, setTime] = useState("09:00");

  function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const customerName = customer.trim();
    const serviceName = service.trim();
    if (!customerName || !serviceName || !date || !time) return;

    createBooking({ customer: customerName, service: serviceName, date, time });
    setCustomer("");
    setService("");
    setDate(getLocalDateKey());
    setTime("09:00");
    setIsOpen(false);
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger
        aria-label="Create a new booking"
        render={<Button><RiAddLine aria-hidden /> New booking</Button>}
      />
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>New booking</DialogTitle>
          <DialogDescription>Add an appointment or fitting.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submitBooking} className="grid gap-5">
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="booking-customer">Customer</FieldLabel>
              <Input id="booking-customer" name="customer" autoComplete="name" placeholder="Customer name" value={customer} onChange={(event) => setCustomer(event.target.value)} required />
            </Field>
            <Field>
              <FieldLabel htmlFor="booking-service">Service or fitting</FieldLabel>
              <Input id="booking-service" name="service" placeholder="For example, Silk press" value={service} onChange={(event) => setService(event.target.value)} required />
            </Field>
            <Field>
              <FieldLabel htmlFor="booking-date">Date</FieldLabel>
              <Input id="booking-date" name="date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
            </Field>
            <Field>
              <FieldLabel htmlFor="booking-time">Start time</FieldLabel>
              <Input id="booking-time" name="time" type="time" value={time} onChange={(event) => setTime(event.target.value)} required />
            </Field>
          </FieldGroup>
          <p className="text-xs text-muted-foreground">
            This booking stays in this browser session. It will not notify the customer or reserve calendar time.
          </p>
          <DialogFooter className="border-t pt-4">
            <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
            <Button type="submit"><RiCalendarCheckLine aria-hidden /> Add booking</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
