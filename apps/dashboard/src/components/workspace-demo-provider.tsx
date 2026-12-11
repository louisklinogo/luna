"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { z } from "zod";
import { demoBookings, type Booking, type BookingStatus } from "@/lib/demo-data";

const workspaceDemoSnapshotSchema = z.object({
  version: z.literal(2),
  bookings: z.array(z.object({
    id: z.string(),
    customer: z.string(),
    initials: z.string(),
    service: z.string(),
    date: z.string(),
    time: z.string(),
    status: z.enum(["Requested", "Confirmed", "Completed", "Cancelled", "Declined"]),
  })),
  readBookingRequestIds: z.array(z.string()).default([]),
});

type WorkspaceDemoSnapshot = z.infer<typeof workspaceDemoSnapshotSchema>;
type BookingDraft = Pick<Booking, "customer" | "service" | "date" | "time">;

const workspaceDemoStorageKey = "luna.workspace-demo.v2";
const defaultWorkspaceDemoSnapshot: WorkspaceDemoSnapshot = {
  version: 2,
  bookings: demoBookings,
  readBookingRequestIds: [],
};

let currentWorkspaceDemoSnapshot = defaultWorkspaceDemoSnapshot;
let workspaceDemoSnapshotInitialized = false;
const workspaceDemoListeners = new Set<() => void>();

function readWorkspaceDemoSnapshot(): WorkspaceDemoSnapshot | null {
  try {
    const stored = window.sessionStorage.getItem(workspaceDemoStorageKey);
    if (!stored) return null;

    const result = workspaceDemoSnapshotSchema.safeParse(JSON.parse(stored));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

function writeWorkspaceDemoSnapshot(snapshot: WorkspaceDemoSnapshot): void {
  try {
    window.sessionStorage.setItem(workspaceDemoStorageKey, JSON.stringify(snapshot));
  } catch {
    return;
  }
}

function getWorkspaceDemoSnapshot(): WorkspaceDemoSnapshot {
  if (!workspaceDemoSnapshotInitialized && typeof window !== "undefined") {
    const snapshot = readWorkspaceDemoSnapshot();
    if (snapshot) currentWorkspaceDemoSnapshot = snapshot;
    workspaceDemoSnapshotInitialized = true;
  }

  return currentWorkspaceDemoSnapshot;
}

function subscribeToWorkspaceDemoSnapshot(listener: () => void): () => void {
  workspaceDemoListeners.add(listener);
  return () => workspaceDemoListeners.delete(listener);
}

function updateWorkspaceDemoSnapshot(
  update: (snapshot: WorkspaceDemoSnapshot) => WorkspaceDemoSnapshot,
): void {
  const nextSnapshot = update(getWorkspaceDemoSnapshot());
  currentWorkspaceDemoSnapshot = nextSnapshot;
  writeWorkspaceDemoSnapshot(nextSnapshot);
  workspaceDemoListeners.forEach((listener) => listener());
}

interface WorkspaceDemoState {
  bookings: Booking[];
  readBookingRequestIds: string[];
  markAllBookingNotificationsRead: () => void;
  markBookingRequestRead: (id: string) => void;
  createBooking: (draft: BookingDraft) => Booking;
  updateBookingStatus: (id: string, status: BookingStatus) => void;
}

const WorkspaceDemoContext = createContext<WorkspaceDemoState | null>(null);

function initialsFor(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

export function WorkspaceDemoProvider({ children }: { children: ReactNode }) {
  const snapshot = useSyncExternalStore(
    subscribeToWorkspaceDemoSnapshot,
    getWorkspaceDemoSnapshot,
    () => defaultWorkspaceDemoSnapshot,
  );
  const { bookings, readBookingRequestIds } = snapshot;

  const markAllBookingNotificationsRead = useCallback(() => {
    updateWorkspaceDemoSnapshot((current) => {
      const readBookingIds = new Set(current.readBookingRequestIds);
      current.bookings
        .filter((booking) => booking.status === "Requested")
        .forEach((booking) => readBookingIds.add(booking.id));
      return { ...current, readBookingRequestIds: [...readBookingIds] };
    });
  }, []);

  const markBookingRequestRead = useCallback((id: string) => {
    updateWorkspaceDemoSnapshot((current) => {
      if (!current.bookings.some((booking) => booking.id === id && booking.status === "Requested")) return current;
      if (current.readBookingRequestIds.includes(id)) return current;
      return { ...current, readBookingRequestIds: [...current.readBookingRequestIds, id] };
    });
  }, []);

  const createBooking = useCallback((draft: BookingDraft) => {
    const booking: Booking = {
      ...draft,
      id: `booking-${crypto.randomUUID()}`,
      initials: initialsFor(draft.customer),
      status: "Requested",
    };
    updateWorkspaceDemoSnapshot((current) => ({
      ...current,
      bookings: [...current.bookings, booking],
      readBookingRequestIds: [...current.readBookingRequestIds, booking.id],
    }));
    return booking;
  }, []);

  const updateBookingStatus = useCallback((id: string, status: BookingStatus) => {
    updateWorkspaceDemoSnapshot((current) => ({
      ...current,
      bookings: current.bookings.map((booking) => booking.id === id ? { ...booking, status } : booking),
    }));
  }, []);

  const value = useMemo(() => ({
    bookings,
    readBookingRequestIds,
    markAllBookingNotificationsRead,
    markBookingRequestRead,
    createBooking,
    updateBookingStatus,
  }), [
    bookings,
    readBookingRequestIds,
    markAllBookingNotificationsRead,
    markBookingRequestRead,
    createBooking,
    updateBookingStatus,
  ]);

  return <WorkspaceDemoContext.Provider value={value}>{children}</WorkspaceDemoContext.Provider>;
}

export function useWorkspaceDemoData(): WorkspaceDemoState {
  const state = useContext(WorkspaceDemoContext);
  if (!state) throw new Error("WorkspaceDemoProvider is missing from the workspace layout.");
  return state;
}
