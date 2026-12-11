import { StatusBadge, type StatusColor } from "@/components/workspace-controls";
import type { BookingStatus, ConversationStatus } from "@/lib/demo-data";

type RecordStatus = BookingStatus | ConversationStatus;

export const recordStatusColors = {
  Open: "lime",
  Waiting: "yellow",
  Closed: "neutral",
  Requested: "yellow",
  Confirmed: "lime",
  Completed: "neutral",
  Cancelled: "rose",
  Declined: "rose",
} as const satisfies Record<RecordStatus, StatusColor>;

export function RecordStatusChip({ status }: { status: RecordStatus }) {
  return <StatusBadge variant="caption" color={recordStatusColors[status]}>{status}</StatusBadge>;
}
