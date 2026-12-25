import "server-only";
import type { Payment } from "@prisma/client";
import { db } from "./db";
import { plan } from "./catalog";

/** Marks a verified payment as paid and applies it once, even if called twice. */
export const settlePayment = (p: Payment) =>
  db.$transaction(async (tx) => {
    const first = await tx.payment.updateMany({ where: { id: p.id, status: { not: "PAID" } }, data: { status: "PAID" } });
    if (!first.count) return;
    if (p.bookingId) await tx.booking.update({ where: { id: p.bookingId }, data: { paymentStatus: "PAID" } });
    if (p.planTier) {
      await tx.subscription.updateMany({ where: { payerId: p.payerId, status: "ACTIVE" }, data: { status: "CANCELLED" } });
      await tx.subscription.create({
        data: {
          payerId: p.payerId, planTier: p.planTier, currency: p.currency, amount: p.amount, provider: p.provider,
          creditsRemaining: plan(p.planTier)!.credits, renewsAt: new Date(Date.now() + 30 * 86400_000),
        },
      });
    }
  });
