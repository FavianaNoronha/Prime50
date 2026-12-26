import "server-only";
import type { Payment, PaymentMethod } from "@prisma/client";
import { baseDue, graceApplies } from "./booking-rules";
import { plan } from "./catalog";
import { db } from "./db";
import { firstName, fmtDateTime, money } from "./format";
import { notifyFamily } from "./notifications";

/** Marks a verified payment as paid and applies it once, even if called twice. */
export const settlePayment = (p: Payment, method?: PaymentMethod) =>
  db.$transaction(async (tx) => {
    const first = await tx.payment.updateMany({ where: { id: p.id, status: { not: "PAID" } }, data: { status: "PAID", ...(method && { method }) } });
    if (!first.count) return;
    if (p.bookingId) {
      const b = await tx.booking.findUniqueOrThrow({ where: { id: p.bookingId } });
      // Plans can change while someone is typing in a UPI PIN. What is not owed any more goes back.
      const base = Math.min(baseDue(b), p.amount);
      const extra = Math.min(Math.max(0, b.addOnAmount - b.addOnPaid), p.amount - base);
      const over = p.amount - base - extra;
      await tx.booking.update({
        where: { id: b.id },
        data: { addOnPaid: { increment: extra }, ...(base > 0 && { paymentStatus: "PAID" }), ...(over > 0 && { paymentStatus: "REFUND_DUE", refundAmount: { increment: over } }) },
      });
    }
    if (p.planTier) {
      // Holds this payer's row, so two payments landing together are handled one after the other.
      await tx.user.update({ where: { id: p.payerId }, data: { goodwillCredit: { increment: 0 } } });
      // Paying for the plan they already have adds a month. Nobody loses money or visits by paying early or twice.
      const same = await tx.subscription.findFirst({ where: { payerId: p.payerId, status: "ACTIVE", planTier: p.planTier, renewsAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
      if (same) {
        await tx.subscription.update({ where: { id: same.id }, data: { renewsAt: new Date(same.renewsAt.getTime() + 30 * 86400_000), creditsRemaining: { increment: plan(p.planTier)!.credits }, remindedAt: null } });
        return;
      }
      await tx.subscription.updateMany({ where: { payerId: p.payerId, status: "ACTIVE" }, data: { status: "CANCELLED" } });
      await tx.subscription.create({
        data: {
          payerId: p.payerId, planTier: p.planTier, currency: p.currency, amount: p.amount, provider: p.provider,
          creditsRemaining: plan(p.planTier)!.credits, renewsAt: new Date(Date.now() + 30 * 86400_000),
        },
      });
    }
  });

/** A failed payment. An urgent visit for a plan member goes ahead anyway, and the family gets a fresh link. */
export async function paymentFailed(p: Payment) {
  const changed = await db.payment.updateMany({ where: { id: p.id, status: { not: "PAID" } }, data: { status: "FAILED" } });
  if (!changed.count || !p.bookingId) return { goesAhead: false };
  const b = await db.booking.findUniqueOrThrow({ where: { id: p.bookingId }, include: { parent: true } });
  const sub = await db.subscription.findFirst({ where: { payerId: b.payerId, status: "ACTIVE", renewsAt: { gt: new Date() } } });
  if (b.status === "CANCELLED" || !graceApplies(b.serviceType, !!sub) || !baseDue(b)) return { goesAhead: false };
  if (b.paymentStatus !== "PAY_LATER_INVOICE") {
    await db.booking.update({ where: { id: b.id }, data: { paymentStatus: "PAY_LATER_INVOICE" } });
    await notifyFamily(b.parent, `The payment of ${money(p.amount, p.currency)} did not go through, but ${firstName(b.parent.fullName)}'s visit on ${fmtDateTime(b.scheduledAt)} still goes ahead. Pay when you can: ${process.env.APP_URL ?? "http://localhost:3000"}/dashboard/visits/${b.id}`, b.id);
  }
  return { goesAhead: true };
}
