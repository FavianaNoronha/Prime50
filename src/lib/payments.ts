import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Payment, PaymentMethod } from "@prisma/client";
import { HttpError } from "./api";
import { BRAND, DEMO_MODE } from "./catalog";

// INR goes through Razorpay, everything else through Stripe.
// With no keys set, the demo runs a sandbox: no provider is contacted and no money moves. A live site refuses instead.
// The live paths follow each provider's REST API but have not been run against real keys yet.
export const providerFor = (currency: string) => (currency === "INR" ? "RAZORPAY" : "STRIPE");
export const isLive = (provider: string) =>
  provider === "RAZORPAY" ? !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) : !!process.env.STRIPE_SECRET_KEY;

/** Whether someone can pay online right now. */
export const canPayOnline = (currency: string) => DEMO_MODE || isLive(providerFor(currency));

/** Razorpay's word for how someone paid, in ours. */
export const methodFrom = (m?: string | null): PaymentMethod | undefined => ({ upi: "UPI", card: "CARD", netbanking: "NETBANKING", wallet: "WALLET" } as Record<string, PaymentMethod>)[m ?? ""];

export type CheckoutStart =
  | { mode: "sandbox" }
  | { mode: "razorpay"; keyId: string; orderId: string }
  | { mode: "stripe"; url: string };

const razorAuth = () =>
  "Basic " + Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");

export async function startCheckout(p: Payment, label: string): Promise<{ start: CheckoutStart; ref: string | null }> {
  if (!isLive(p.provider)) return { start: { mode: "sandbox" }, ref: null };
  const minor = p.amount * 100;
  if (p.provider === "RAZORPAY") {
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: razorAuth(), "Content-Type": "application/json" },
      body: JSON.stringify({ amount: minor, currency: p.currency, receipt: p.id }),
    });
    if (!res.ok) throw new HttpError(502, "The payment provider did not respond. Nothing was charged.");
    const order = (await res.json()) as { id: string };
    return { start: { mode: "razorpay", keyId: process.env.RAZORPAY_KEY_ID!, orderId: order.id }, ref: order.id };
  }
  const base = process.env.APP_URL ?? "http://localhost:3000";
  const form = new URLSearchParams({
    mode: "payment",
    success_url: `${base}/dashboard/payment-return?payment=${p.id}`,
    cancel_url: `${base}/dashboard`,
    client_reference_id: p.id,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": p.currency.toLowerCase(),
    "line_items[0][price_data][unit_amount]": String(minor),
    "line_items[0][price_data][product_data][name]": `${BRAND}: ${label}`,
  });
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
    body: form,
  });
  if (!res.ok) throw new HttpError(502, "The payment provider did not respond. Nothing was charged.");
  const session = (await res.json()) as { id: string; url: string };
  return { start: { mode: "stripe", url: session.url }, ref: session.id };
}

/** Stripe signs the time and the body together. An old message is refused, so a copied one cannot be played back. */
export function signedByStripe(raw: string, header: string | null, secret: string, now = Date.now()) {
  const parts = (header ?? "").split(",").map((x) => x.trim().split("="));
  const t = parts.find(([k]) => k === "t")?.[1] ?? "";
  if (!/^\d+$/.test(t) || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const want = createHmac("sha256", secret).update(`${t}.${raw}`).digest();
  return parts.some(([k, v]) => { const got = Buffer.from(k === "v1" ? v ?? "" : "", "hex"); return got.length === want.length && timingSafeEqual(want, got); });
}

/** True only when the provider itself confirms the money arrived. The browser's word is never enough. */
export async function verifyPayment(p: Payment, proof: { razorpayPaymentId?: string; razorpaySignature?: string }) {
  if (p.isSandbox) return DEMO_MODE && !isLive(p.provider);
  if (!p.providerRef) return false;
  if (p.provider === "RAZORPAY") {
    if (!proof.razorpayPaymentId || !proof.razorpaySignature) return false;
    const want = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!).update(`${p.providerRef}|${proof.razorpayPaymentId}`).digest();
    const got = Buffer.from(proof.razorpaySignature, "hex");
    return want.length === got.length && timingSafeEqual(want, got);
  }
  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(p.providerRef)}`, {
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
  });
  return res.ok && ((await res.json()) as { payment_status: string }).payment_status === "paid";
}
