// The visit's life cycle, with no database access so it can be unit tested.
import type { BookingStatus } from "@prisma/client";

const NEXT: Record<BookingStatus, readonly BookingStatus[]> = {
  PENDING: ["ASSIGNED", "CANCELLED"],
  // EN_ROUTE is optional: a companion who walks across the road can check in straight away.
  ASSIGNED: ["EN_ROUTE", "IN_PROGRESS", "PENDING", "CANCELLED"],
  // PENDING again when the companion cannot come and we send someone else.
  EN_ROUTE: ["IN_PROGRESS", "PENDING", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED"],
  COMPLETED: ["REPORT_SENT"],
  REPORT_SENT: [],
  CANCELLED: [],
};
export const canMove = (from: BookingStatus, to: BookingStatus) => NEXT[from].includes(to);
/** Only a visit that really happened can be reviewed. */
export const canReview = (s: BookingStatus) => s === "COMPLETED" || s === "REPORT_SENT";
