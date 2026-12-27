import "server-only";
import { service } from "./catalog";
import { db } from "./db";
import { firstName, istDate } from "./format";

export interface Earning { id: string; day: string; what: string; who: string; amount: number; waiting: boolean; paid: boolean }

/** Finished visits, extra hours and paid cancellations, newest first. A visit counts once its report is sent. */
export async function earnings(companionId: string): Promise<Earning[]> {
  const [visits, extra, items] = await Promise.all([
    db.booking.findMany({ where: { companionId, status: { in: ["COMPLETED", "REPORT_SENT"] } }, include: { parent: true } }),
    db.bookingEvent.findMany({ where: { companionId, payoutInr: { gt: 0 } }, include: { booking: { include: { parent: true } } } }),
    db.payoutItem.findMany({ where: { payout: { companionId } }, select: { earnedId: true } }),
  ]);
  const paid = new Set(items.map((i) => i.earnedId));
  return [
    ...visits.map((b) => ({ id: b.id, day: istDate(b.scheduledAt), what: service(b.serviceType).name, who: firstName(b.parent.fullName), amount: service(b.serviceType).payoutInr, waiting: b.status === "COMPLETED", paid: paid.has(b.id) })),
    ...extra.map((e) => ({ id: e.id, day: istDate(e.createdAt), what: e.kind === "OVERTIME" ? "Extra hour" : "Cancelled visit, your time and travel", who: firstName(e.booking.parent.fullName), amount: e.payoutInr, waiting: false, paid: paid.has(e.id) })),
  ].sort((a, b) => b.day.localeCompare(a.day));
}
export const total = (list: Earning[]) => list.filter((e) => !e.waiting).reduce((n, e) => n + e.amount, 0);
