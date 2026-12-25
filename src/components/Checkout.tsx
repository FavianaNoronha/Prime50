"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { call } from "@/lib/client";
import { money } from "@/lib/format";
import type { CheckoutStart } from "@/lib/payments";
import { Dialog } from "./Dialog";
import { ErrorNote } from "./bits";

interface Started { paymentId: string; provider: string; amount: number; currency: string; label: string; start: CheckoutStart }

function loadRazorpay() {
  return new Promise<void>((ok, fail) => {
    if ("Razorpay" in window) return ok();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => ok();
    s.onerror = () => fail(new Error("The payment window did not load. Please try again."));
    document.head.append(s);
  });
}

/** Opens Razorpay (₹) or Stripe ($) when keys are set, or a clearly labelled sandbox when they are not. */
export function useCheckout(onPaid: () => void) {
  const [sandbox, setSandbox] = useState<Started | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const confirm = async (d: Record<string, unknown>) => {
    setBusy(true);
    try {
      await call("/api/payments/confirm", "POST", d);
      setSandbox(null);
      onPaid();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  const pay = async (what: { kind: "booking"; bookingId: string } | { kind: "plan"; planTier: string }) => {
    setError("");
    setBusy(true);
    try {
      const s = await call<Started>("/api/payments/checkout", "POST", what);
      if (s.start.mode === "sandbox") setSandbox(s);
      else if (s.start.mode === "stripe") location.assign(s.start.url);
      else {
        await loadRazorpay();
        const { keyId, orderId } = s.start;
        const Razorpay = (window as unknown as { Razorpay: new (o: object) => { open(): void } }).Razorpay;
        new Razorpay({
          key: keyId, order_id: orderId, name: "Prime50", description: s.label, theme: { color: "#0F6A5E" },
          handler: (r: { razorpay_payment_id: string; razorpay_signature: string }) =>
            void confirm({ paymentId: s.paymentId, razorpayPaymentId: r.razorpay_payment_id, razorpaySignature: r.razorpay_signature }),
        }).open();
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  const dialog = (
    <Dialog open={!!sandbox} onClose={() => setSandbox(null)} title="Sandbox checkout">
      {sandbox && (
        <div className="space-y-4">
          <p className="rounded-lg bg-clay-soft p-3 text-sm">Practice payment. No provider is contacted and no money moves.</p>
          <div className="flex items-baseline justify-between"><p>{sandbox.label}</p><p className="font-mono text-2xl font-semibold">{money(sandbox.amount, sandbox.currency)}</p></div>
          <p className="text-sm text-muted">With live keys this opens {sandbox.provider === "RAZORPAY" ? "Razorpay (UPI, cards, net banking)" : "Stripe (international cards)"}.</p>
          <ErrorNote>{error}</ErrorNote>
          <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={() => void confirm({ paymentId: sandbox.paymentId })}>Pretend it was paid</button>
          <button type="button" className="btn btn-quiet w-full" disabled={busy} onClick={() => void confirm({ paymentId: sandbox.paymentId, failed: true })}>Pretend it failed</button>
        </div>
      )}
    </Dialog>
  );
  return { pay, dialog, error: sandbox ? "" : error, busy };
}

export function PayButton({ what, children, className = "btn btn-primary" }: { what: { kind: "booking"; bookingId: string } | { kind: "plan"; planTier: string }; children: ReactNode; className?: string }) {
  const router = useRouter();
  const c = useCheckout(() => router.refresh());
  return (
    <>
      <button type="button" className={className} disabled={c.busy} onClick={() => void c.pay(what)}>{children}</button>
      <ErrorNote>{c.error}</ErrorNote>
      {c.dialog}
    </>
  );
}
