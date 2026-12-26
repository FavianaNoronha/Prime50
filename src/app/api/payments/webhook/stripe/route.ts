import { HttpError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { signedByStripe } from "@/lib/payments";
import { paymentFailed, settlePayment } from "@/lib/settle";

interface Session { id?: string; payment_status?: string; amount_total?: number; currency?: string }

/** Stripe calls this even if the family closes the page before coming back. Only a correct, recent signature is believed. */
export const POST = route(async (req) => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new HttpError(404, "Not set up.");
  const raw = await req.text();
  if (!signedByStripe(raw, req.headers.get("stripe-signature"), secret)) throw new HttpError(401, "Bad signature.");
  const e = JSON.parse(raw) as { type: string; data?: { object?: Session } }, s = e.data?.object;
  if (!s?.id || !e.type.startsWith("checkout.session.")) return { ok: true };
  const p = await db.payment.findFirst({ where: { providerRef: s.id, provider: "STRIPE", isSandbox: false } });
  if (!p) return { ok: true };
  if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(e.type)) {
    if (s.payment_status === "paid" && s.amount_total === p.amount * 100 && s.currency?.toUpperCase() === p.currency) await settlePayment(p, "CARD");
  } else if (["checkout.session.async_payment_failed", "checkout.session.expired"].includes(e.type)) await paymentFailed(p);
  return { ok: true };
});
