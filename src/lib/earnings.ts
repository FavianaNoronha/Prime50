import "server-only";
import type { ServiceType } from "@prisma/client";
import { service } from "./catalog";
import { db } from "./db";
import { firstName, istDate } from "./format";

export type EarningKind = "VISIT" | "TIME" | "CANCELLED" | "LOYALTY" | "GUARANTEE";
/** `amount` is everything on the line, and `travel` is the part of it that is for travel. `list` is the price before any discount. */
export interface Earning { id: string; kind: EarningKind; day: string; what: string; who: string; amount: number; travel: number; list: number; level?: string; waiting: boolean; paid: boolean }

/** Visits from before levels existed keep the pay they had then. */
export const visitPay = (b: { payInr: number | null; serviceType: ServiceType }) => b.payInr ?? service(b.serviceType).payoutInr;

/** Finished visits, extra time, paid cancellations and bonuses, newest first. A visit counts once its report is sent. */
export async function earnings(companionId: string): Promise<Earning[]> {
  const [visits, events, extras, items] = await Promise.all([
    db.booking.findMany({ where: { companionId, status: { in: ["COMPLETED", "REPORT_SENT"] } }, include: { parent: true } }),
    db.bookingEvent.findMany({ where: { companionId, payoutInr: { gt: 0 } }, include: { booking: { include: { parent: true } } } }),
    db.payExtra.findMany({ where: { companionId } }),
    db.payoutItem.findMany({ where: { payout: { companionId } }, select: { earnedId: true } }),
  ]);
  const paid = new Set(items.map((i) => i.earnedId));
  return [
    ...visits.map((b): Earning => ({ id: b.id, kind: "VISIT", day: istDate(b.scheduledAt), what: service(b.serviceType).name, who: firstName(b.parent.fullName), amount: visitPay(b) + (b.travelInr ?? 0), travel: b.travelInr ?? 0, list: service(b.serviceType).inr, level: b.payLevel ?? undefined, waiting: b.status === "COMPLETED", paid: paid.has(b.id) })),
    ...events.map((e): Earning => ({ id: e.id, kind: e.kind === "OVERTIME" ? "TIME" : "CANCELLED", day: istDate(e.createdAt), what: e.kind === "OVERTIME" ? "Extra time" : "Cancelled visit", who: firstName(e.booking.parent.fullName), amount: e.payoutInr, travel: 0, list: 0, waiting: false, paid: paid.has(e.id) })),
    ...extras.map((e): Earning => ({ id: e.id, kind: e.kind as EarningKind, day: e.day, what: e.kind === "LOYALTY" ? "Loyalty bonus" : "Guaranteed minimum", who: e.note, amount: e.amount, travel: 0, list: 0, waiting: false, paid: paid.has(e.id) })),
  ].sort((a, b) => b.day.localeCompare(a.day));
}
export const total = (list: Earning[]) => list.filter((e) => !e.waiting).reduce((n, e) => n + e.amount, 0);
