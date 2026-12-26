"use client";
import { BRAND } from "@/lib/catalog";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { PaymentMethod } from "@prisma/client";
import { CreditCard, Landmark, Smartphone, Wallet } from "lucide-react";
import { call } from "@/lib/client";
import { money } from "@/lib/format";
import type { CheckoutStart } from "@/lib/payments";
import { Dialog } from "./Dialog";
import { ErrorNote } from "./bits";

type What = { kind: "booking"; bookingId: string } | { kind: "plan"; planTier: string };
export const METHODS = [
  { id: "UPI", name: "UPI", hint: "Google Pay, PhonePe, Paytm, BHIM or a QR code", icon: Smartphone, razorpay: "upi" },
  { id: "CARD", name: "Card", hint: "Credit or debit", icon: CreditCard, razorpay: "card" },
  { id: "NETBANKING", name: "Net banking", hint: "Your own bank's page", icon: Landmark, razorpay: "netbanking" },
  { id: "WALLET", name: "Wallet", hint: "Mobile wallets", icon: Wallet, razorpay: "wallet" },
] as const;

/** For payments in rupees. Payments in dollars go to Stripe's own page. */
export function MethodPicker({ value, onChange }: { value: PaymentMethod; onChange: (m: PaymentMethod) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="label">Pay with</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {METHODS.map((m) => <label key={m.id} className={`flex cursor-pointer items-center gap-3 rounded-[14px] border p-3 ${value === m.id ? "border-teal bg-[#dcefe9]" : "border-line hover:bg-mist"}`}><input type="radio" name="pay-method" className="size-4 shrink-0 accent-teal" checked={value === m.id} onChange={() => onChange(m.id)} /><m.icon size={20} className="shrink-0 text-teal" aria-hidden /><span><strong>{m.name}</strong><span className="block text-sm text-muted">{m.hint}</span></span></label>)}
      </div>
    </fieldset>
  );
}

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
  const [sandbox, setSandbox] = useState<(Started & { method?: PaymentMethod }) | null>(null);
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

  const pay = async (what: What, method?: PaymentMethod) => {
    setError("");
    setBusy(true);
    try {
      const s = await call<Started>("/api/payments/checkout", "POST", { ...what, method });
      if (s.start.mode === "sandbox") setSandbox({ ...s, method });
      else if (s.start.mode === "stripe") location.assign(s.start.url);
      else {
        await loadRazorpay();
        const { keyId, orderId } = s.start;
        const Razorpay = (window as unknown as { Razorpay: new (o: object) => { open(): void; on(e: string, f: () => void): void } }).Razorpay;
        const chosen = METHODS.find((m) => m.id === method);
        let failed = false;
        const box = new Razorpay({
          // The chosen way to pay comes first. The others stay available below it.
          ...(chosen && { config: { display: { blocks: { chosen: { name: `Pay by ${chosen.name}`, instruments: [{ method: chosen.razorpay }] } }, sequence: ["block.chosen"], preferences: { show_default_blocks: true } } } }),
          // Closing the window after a failed try tells us, so an urgent visit can go ahead.
          modal: { ondismiss: () => { if (failed) void confirm({ paymentId: s.paymentId, failed: true }); } },
          key: keyId, order_id: orderId, name: BRAND, description: s.label, theme: { color: "#0F6A5E" },
          handler: (r: { razorpay_payment_id: string; razorpay_signature: string }) =>
            void confirm({ paymentId: s.paymentId, razorpayPaymentId: r.razorpay_payment_id, razorpaySignature: r.razorpay_signature }),
        });
        box.on("payment.failed", () => { failed = true; });
        box.open();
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
          <p className="text-sm text-muted">With live keys this opens {sandbox.provider === "RAZORPAY" ? `Razorpay${sandbox.method ? `, ready to pay by ${METHODS.find((m) => m.id === sandbox.method)!.name}` : ""}` : "Stripe (international cards)"}.</p>
          <ErrorNote>{error}</ErrorNote>
          <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={() => void confirm({ paymentId: sandbox.paymentId })}>Pretend it was paid</button>
          <button type="button" className="btn btn-quiet w-full" disabled={busy} onClick={() => void confirm({ paymentId: sandbox.paymentId, failed: true })}>Pretend it failed</button>
        </div>
      )}
    </Dialog>
  );
  return { pay, dialog, error: sandbox ? "" : error, busy };
}

export function PayButton({ what, children, className = "btn btn-primary", currency = "INR" }: { what: What; children: ReactNode; className?: string; currency?: string }) {
  const router = useRouter();
  const [choosing, setChoosing] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const c = useCheckout(() => router.refresh());
  return (
    <>
      <button type="button" className={className} disabled={c.busy} onClick={() => (currency === "INR" ? setChoosing(true) : void c.pay(what))}>{children}</button>
      <ErrorNote>{c.error}</ErrorNote>
      <Dialog open={choosing} onClose={() => setChoosing(false)} title="How would you like to pay?"><div className="space-y-4"><MethodPicker value={method} onChange={setMethod} /><button type="button" className="btn btn-primary w-full" onClick={() => { setChoosing(false); void c.pay(what, method); }}>Continue</button></div></Dialog>
      {c.dialog}
    </>
  );
}
