"use client";
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";

interface Sent { phone: string; minutes: number; wait: number; demo?: string }

/** Mobile number, then the six-digit code. Used to sign in, to join, and to add a number to an open account. */
export function PhoneForm({ add, as, next }: { add?: boolean; as?: "helper"; next?: string }) {
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const [left, setLeft] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const code = useRef<HTMLInputElement>(null);
  useEffect(() => { if (sent) code.current?.focus(); }, [sent]);
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setError(""); try { await fn(); } catch (e) { setError((e as Error).message); } setBusy(false); };
  const send = () => run(async () => { const s = await call<Sent>("/api/auth/phone", "POST", { phone }); setSent(s); setLeft(s.wait); });
  const check = (typed: string) => run(async () => {
    const r = await call<{ home?: string }>("/api/auth/phone", "PUT", { phone, code: typed, ...(add && { add }) });
    const extra = as === "helper" ? "?as=helper" : next ? `?next=${encodeURIComponent(next)}` : "";
    location.assign(add ? "/account" : r.home === "/register/details" ? r.home + extra : r.home === "/dashboard" ? next ?? r.home : r.home!);
  });
  if (!sent) return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <div><label className="label" htmlFor="mobile">Mobile number</label>
        <input id="mobile" type="tel" inputMode="tel" autoComplete="tel" className="field text-lg" placeholder="98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} required maxLength={25} /></div>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Sending" : "Send me a code"}</button>
    </form>
  );
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void check(code.current?.value ?? ""); }}>
      {sent.demo ? <p role="status" className="rounded-[14px] bg-clay-soft p-3"><strong>Test version.</strong> On a real phone this comes as a text message: &ldquo;{sent.demo}&rdquo;</p> : <p role="status">We sent a code to {sent.phone}. It works for {sent.minutes} minutes.</p>}
      <div><label className="label" htmlFor="otp">Six-digit code</label>
        <input ref={code} id="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} className="field font-mono text-2xl tracking-[0.3em]" required /></div>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Checking" : add ? "Add this number" : "Continue"}</button>
      <div className="flex flex-wrap justify-between gap-x-4"><button type="button" className="link min-h-11" onClick={() => { setSent(null); setError(""); }}>Change the number</button>
        <button type="button" className="link min-h-11 disabled:no-underline disabled:opacity-60" disabled={busy || left > 0} onClick={send}>{left > 0 ? `New code in ${left} s` : "Send a new code"}</button></div>
    </form>
  );
}
