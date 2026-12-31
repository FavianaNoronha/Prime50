// What a visit costs when plans change. No database access, so every rule can be unit tested.
import type { BookingStatus, CancellationReason, PaymentStatus, PlanTier, ServiceType } from "@prisma/client";
import { money } from "./format";

const HOUR = 3600_000;
export const GOODWILL = { INR: 250, USD: 3 };
/** Extra time comes in half hours. */
export const EXTRA_MIN = 30;
export const MAX_EXTRA_MIN = 240;
export const RESCHEDULE_HOURS = 2;
export const NO_SHOW_AFTER_MIN = 15;
export const BACKUP_SLA_HOURS = 4;
/** Visits that must never wait for a payment to go through. */
export const URGENT: readonly ServiceType[] = ["OPD_ESCORT", "EMERGENCY_SUPPORT"];

/** Null when a visit can be booked for this time, otherwise the reason it cannot. */
export function visitTimeProblem(type: ServiceType, at: Date, now = new Date()) {
  if (!Number.isFinite(at.getTime())) return "Please choose a valid date and time.";
  if (at.getTime() < now.getTime() + HOUR / 2 && type !== "EMERGENCY_SUPPORT") return "Please choose a time at least 30 minutes from now.";
  if (at.getTime() > now.getTime() + 180 * 24 * HOUR) return "Please choose a date within the next six months.";
  return null;
}

export const inCurrency = (t: { INR: number; USD: number }, currency: string) => (currency === "USD" ? t.USD : t.INR);
export const OWED: readonly PaymentStatus[] = ["UNPAID", "PAY_LATER", "PAY_LATER_INVOICE"];
export type UserReason = "MEDICAL_EMERGENCY_WAIVER" | "COMPANION_NO_SHOW" | "PARENT_REFUSED_AT_DOOR";

export interface CancelInput {
  status: BookingStatus;
  scheduledAt: Date;
  hasCompanion: boolean;
  price: number;
  currency: string;
  paymentStatus: PaymentStatus;
  goodwillUsed: number;
  /** What the helper would earn, what they get when a family cancels late, and how late that is. */
  helper: { visit: number; travel: number; late: number; lateHours: number };
}
export interface CancelOutcome {
  reason: CancellationReason;
  refundPercent: number;
  /** What the family still pays, whether kept from what they paid or due now. */
  fee: number;
  refund: number;
  creditBack: number;
  goodwillBack: number;
  payoutInr: number;
  travelInr: number;
  paymentStatus: PaymentStatus;
}

/** Which timing band applies. Leaving home counts as the last hour, however early the companion set out. */
export function timingBand(status: BookingStatus, scheduledAt: Date, now = new Date()): "USER_EARLY" | "USER_LATE" | "USER_LAST_MIN" {
  const left = scheduledAt.getTime() - now.getTime();
  if (status === "EN_ROUTE" || left < HOUR) return "USER_LAST_MIN";
  return left > 4 * HOUR ? "USER_EARLY" : "USER_LATE";
}

export function cancelOutcome(b: CancelInput, chosen?: UserReason, now = new Date()): CancelOutcome {
  const band = timingBand(b.status, b.scheduledAt, now);
  const reason: CancellationReason = chosen ?? band;
  const travelled = b.status === "EN_ROUTE" || b.scheduledAt <= now;
  const refundPercent =
    reason === "USER_LATE" ? 50
      // The plan allows 0 to 25%. 25% goes back only while nobody has set out and the time has not come.
      : reason === "USER_LAST_MIN" ? (travelled ? 0 : 25)
      : reason === "PARENT_REFUSED_AT_DOOR" ? 0
      : 100;
  // The helper's side has its own clock. They kept the time free, whatever the family is charged and whatever the reason.
  const byUs = reason === "COMPANION_NO_SHOW", h = b.helper;
  const payoutInr = !b.hasCompanion || byUs ? 0 : reason === "PARENT_REFUSED_AT_DOOR" ? h.visit : travelled || b.scheduledAt.getTime() - now.getTime() < h.lateHours * HOUR ? Math.min(h.late, h.visit) : 0;
  const travelInr = b.hasCompanion && !byUs && travelled ? h.travel : 0;
  const back = Math.round((b.price * refundPercent) / 100);
  const paid = b.paymentStatus === "PAID", credit = b.paymentStatus === "PLAN_CREDIT";
  // A checkout nobody finished, for a visit nobody was sent to, was never really booked.
  const owed = OWED.includes(b.paymentStatus) && !(b.paymentStatus === "UNPAID" && !b.hasCompanion);
  const fee = paid || owed ? b.price - back : 0;
  return {
    reason, refundPercent, fee,
    refund: paid ? back : 0,
    creditBack: credit ? (refundPercent === 100 ? 1 : refundPercent === 50 ? 0.5 : 0) : 0,
    goodwillBack: Math.round((b.goodwillUsed * refundPercent) / 100),
    payoutInr, travelInr,
    paymentStatus: paid ? (back > 0 ? "REFUND_DUE" : "PAID") : owed ? (fee > 0 ? "PAY_LATER" : "NOT_REQUIRED") : OWED.includes(b.paymentStatus) ? "NOT_REQUIRED" : credit && refundPercent === 100 ? "NOT_REQUIRED" : b.paymentStatus,
  };
}

/** The breakdown shown before anyone confirms. */
export function explainCancel(o: CancelOutcome, b: Pick<CancelInput, "paymentStatus" | "currency" | "price">): string[] {
  const why: Record<CancellationReason, string> = {
    USER_EARLY: "More than 4 hours before the visit: free to cancel.",
    USER_LATE: "Between 1 and 4 hours before the visit: half is charged, because a helper has kept this time free.",
    USER_LAST_MIN: "Less than 1 hour before the visit, or the helper is already on the way: most or all of it is charged.",
    MEDICAL_EMERGENCY_WAIVER: "Medical emergency: nothing is charged, whatever the time.",
    COMPANION_NO_SHOW: "The helper did not come: you pay nothing for this visit, and we send someone else.",
    PARENT_REFUSED_AT_DOOR: "The helper reached the door, so the visit is charged.",
    WEATHER_CLUB_CANCEL: "Cancelled for the weather. Nothing is charged.",
  };
  const lines = [why[o.reason]];
  if (b.paymentStatus === "PLAN_CREDIT")
    lines.push(o.creditBack === 1 ? "Your plan visit comes back in full." : o.creditBack ? "Half a plan visit is used, and half comes back." : "1 plan visit is used.");
  else if (b.price > 0) {
    if (o.refund) lines.push(`Refund: ${money(o.refund, b.currency)}.`);
    lines.push(o.fee ? `Charge: ${money(o.fee, b.currency)}.` : "Charge: nothing.");
  }
  if (o.goodwillBack) lines.push(`${money(o.goodwillBack, b.currency)} goodwill credit comes back.`);
  if (o.payoutInr) lines.push("The helper is paid for the time they kept for you.");
  return lines;
}

export interface Owing { status: BookingStatus; paymentStatus: PaymentStatus; priceAmount: number; feeAmount: number; addOnAmount: number; addOnPaid: number }
/** The visit itself (or its cancellation charge), without extra hours. */
export const baseDue = (b: Owing) => (!OWED.includes(b.paymentStatus) ? 0 : b.status === "CANCELLED" ? b.feeAmount : b.priceAmount);
export const amountDue = (b: Owing) => baseDue(b) + Math.max(0, b.addOnAmount - b.addOnPaid);

/** Null when a free move is allowed, otherwise the reason it is not. */
export function rescheduleProblem(b: { status: BookingStatus; scheduledAt: Date; rescheduledCount: number }, now = new Date()) {
  if (b.status !== "PENDING" && b.status !== "ASSIGNED") return "This visit has already started, so it cannot be moved.";
  if (b.rescheduledCount >= 1) return "This visit has already been moved once. You can cancel it and book a new time.";
  if (b.scheduledAt.getTime() - now.getTime() <= RESCHEDULE_HOURS * HOUR) return `A visit can be moved until ${RESCHEDULE_HOURS} hours before it starts.`;
  return null;
}

/** Half an hour more. It is free on Peace of Mind Complete. */
export const overtimePrice = (currency: string, inr: number, plan?: PlanTier | null) => (plan === "COMPLETE" ? 0 : inCurrency({ INR: inr, USD: 3 }, currency));
/** A plan member's urgent visit goes ahead even when money does not. */
export const graceApplies = (serviceType: ServiceType, hasPlan: boolean) => hasPlan && URGENT.includes(serviceType);
