"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Clock3, PhoneCall } from "lucide-react";
import { call } from "@/lib/client";
import { istDate, money } from "@/lib/format";
import { Dialog } from "./Dialog";
import { ErrorNote } from "./bits";

type Reason = "MEDICAL_EMERGENCY_WAIVER" | "COMPANION_NO_SHOW" | "PARENT_REFUSED_AT_DOOR";
interface Quote { fee: number; refund: number; currency: string; lines: string[] }

/** Shows exactly what cancelling costs, and charges no more than what was shown. */
export function CancelVisit({ id, reason: fixed, label = "Cancel visit", title = "Cancel this visit?", confirm = "Yes, cancel it", canWaive = true, className = "btn btn-quiet" }: { id: string; reason?: Reason; label?: string; title?: string; confirm?: string; canWaive?: boolean; className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [medical, setMedical] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const reason = fixed ?? (medical ? "MEDICAL_EMERGENCY_WAIVER" : undefined);

  const load = useCallback(async () => {
    setQuote(null);
    try { setQuote(await call<Quote>(`/api/bookings/${id}/cancel${reason ? `?reason=${reason}` : ""}`)); } catch (e) { setError((e as Error).message); }
  }, [id, reason]);
  useEffect(() => { if (open) { setError(""); void load(); } }, [open, load]);

  const go = async () => {
    setBusy(true);
    setError("");
    try {
      await call(`/api/bookings/${id}/cancel`, "POST", { reason, expectFee: quote!.fee, note: note || undefined });
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      void load();
    }
    setBusy(false);
  };
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        <div className="space-y-4">
          {!fixed && canWaive && <label className="flex items-start gap-3 rounded-[14px] bg-sage p-4"><input type="checkbox" className="mt-1 size-5 shrink-0 accent-teal" checked={medical} onChange={(e) => setMedical(e.target.checked)} /><span><strong>It is a medical emergency</strong><span className="block text-sm">Nothing is charged, whatever the time. Our team will call to see how they are.</span></span></label>}
          {quote ? <ul aria-live="polite" className="space-y-1.5 rounded-[14px] border border-line p-4" data-testid="cancel-breakdown">{quote.lines.map((l, i) => <li key={l} className={i ? "" : "font-semibold"}>{l}</li>)}</ul> : !error && <p className="text-muted">Working out the cost</p>}
          {reason && <div><label className="label" htmlFor={`why-${id}`}>Anything we should know? (optional)</label><input id={`why-${id}`} className="field" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></div>}
          <ErrorNote>{error}</ErrorNote>
          <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-primary" disabled={!quote || busy} onClick={() => void go()}>{confirm}{quote && quote.fee > 0 && reason !== "COMPANION_NO_SHOW" ? `, charge ${money(quote.fee, quote.currency)}` : ""}</button><button type="button" className="btn btn-quiet" onClick={() => setOpen(false)}>Go back</button></div>
        </div>
      </Dialog>
    </>
  );
}

export function MoveVisit({ id, companion }: { id: string; companion: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [busy, setBusy] = useState(false);
  const [clash, setClash] = useState(false);
  const [error, setError] = useState("");
  const go = async (anyCompanion: boolean) => {
    setBusy(true);
    setError("");
    try {
      await call(`/api/bookings/${id}/reschedule`, "POST", { date, time, anyCompanion });
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setClash(/is busy then/.test((e as Error).message));
    }
    setBusy(false);
  };
  return (
    <>
      <button type="button" className="btn btn-quiet" onClick={() => setOpen(true)}>Change the time</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Change the time">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void go(false); }}>
          <p>You can move a visit once, free of charge, until 2 hours before it starts.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="mv-date">New date</label><input id="mv-date" type="date" className="field" min={istDate()} required value={date} onChange={(e) => { setDate(e.target.value); setClash(false); }} /></div>
            <div><label className="label" htmlFor="mv-time">Time in India (IST)</label><input id="mv-time" type="time" className="field" required value={time} onChange={(e) => { setTime(e.target.value); setClash(false); }} /></div>
          </div>
          <ErrorNote>{error}</ErrorNote>
          <div className="flex flex-wrap gap-3"><button className="btn btn-primary" disabled={busy}>Move the visit</button>{clash && companion && <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void go(true)}>Send someone other than {companion}</button>}</div>
        </form>
      </Dialog>
    </>
  );
}

/** One tap: yes or no to extra time. */
export function OvertimeAsk({ id, companion, member, price, currency }: { id: string; companion: string; member: string; price: number; currency: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const say = async (approve: boolean) => {
    setBusy(true);
    try { await call(`/api/bookings/${id}/extend`, "POST", { approve }); router.refresh(); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <section className="mb-6 rounded-[14px] bg-clay-soft p-4" aria-label="Extra time">
      <p className="flex gap-2 text-lg font-semibold"><Clock3 size={22} className="mt-0.5 shrink-0 text-clay" aria-hidden /> The doctor is running late</p>
      <p className="mt-1">{companion} can stay half an hour more with {member} for {price ? money(price, currency) : "no extra charge"}.</p>
      <div className="mt-3 flex flex-wrap gap-3"><button type="button" className="btn btn-primary" disabled={busy} onClick={() => void say(true)}>Yes, stay half an hour more</button><button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void say(false)}>No, bring them home</button></div>
      <ErrorNote>{error}</ErrorNote>
    </section>
  );
}

export const CallLink = ({ phone, children, className = "btn btn-quiet" }: { phone: string | null; children: React.ReactNode; className?: string }) =>
  phone ? <a className={className} href={`tel:${phone.replace(/\s/g, "")}`}><PhoneCall size={18} aria-hidden /> {children}</a> : null;
