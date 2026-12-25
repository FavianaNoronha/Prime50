import { createHmac, timingSafeEqual } from "node:crypto";
import { HttpError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { methodFrom } from "@/lib/payments";
import { paymentFailed, settlePayment } from "@/lib/settle";

/** Razorpay calls this even if the family closes the page after paying by UPI. Only a correct signature is believed. */
export const POST = route(async (req) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) throw new HttpError(404, "Not set up.");
  const raw = await req.text();
  const want = createHmac("sha256", secret).update(raw).digest(), got = Buffer.from(req.headers.get("x-razorpay-signature") ?? "", "hex");
  if (want.length !== got.length || !timingSafeEqual(want, got)) throw new HttpError(401, "Bad signature.");
  const e = JSON.parse(raw) as { event: string; payload?: { payment?: { entity?: { order_id?: string; method?: string; amount?: number; currency?: string } } } };
  const paid = e.payload?.payment?.entity;
  if (!paid?.order_id) return { ok: true };
  const p = await db.payment.findFirst({ where: { providerRef: paid.order_id, provider: "RAZORPAY", isSandbox: false } });
  if (!p) return { ok: true };
  if ((e.event === "payment.captured" || e.event === "order.paid") && paid.amount === p.amount * 100 && paid.currency === p.currency) await settlePayment(p, methodFrom(paid.method));
  else if (e.event === "payment.failed") await paymentFailed(p);
  return { ok: true };
});
