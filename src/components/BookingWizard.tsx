"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ServiceType } from "@prisma/client";
import { LAYERS, SERVICES, service } from "@/lib/catalog";
import { call } from "@/lib/client";
import { fmtDateTime, fromIst, istDate, money } from "@/lib/format";
import { useCheckout } from "./Checkout";
import { ErrorNote } from "./bits";

interface Quote { amount: number; base: number; currency: string; company?: string; percent?: number }
interface Props { parentId: string; parentName: string; hospitals: string[]; preferred: string | null; currency: string; credits: number; hasPlan: boolean }

export function BookingWizard(p: Props) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [type, setType] = useState<ServiceType>("OPD_ESCORT");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [place, setPlace] = useState(p.preferred ?? "");
  const [notes, setNotes] = useState("");
  const [code, setCode] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [payWith, setPayWith] = useState<"credit" | "checkout">(p.credits > 0 ? "credit" : "checkout");
  const [created, setCreated] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const checkout = useCheckout(() => router.push(`/dashboard/visits/${created}`));
  const s = service(type);
  const free = !!s.quote || (type === "EMERGENCY_SUPPORT" && p.hasPlan);
  const base = free ? 0 : p.currency === "USD" ? s.usd : s.inr;
  const total = quote?.amount ?? base;
  const atHome = !["OPD_ESCORT", "EMERGENCY_SUPPORT"].includes(type);

  useEffect(() => { setQuote(null); setPlace(atHome ? "Home" : p.preferred ?? ""); }, [type, atHome, p.preferred]);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current !== step) window.scrollTo({ top: 0 });
    shown.current = step;
    setError("");
  }, [step]);

  const applyCode = async () => {
    setError("");
    try {
      setQuote(await call<Quote>("/api/payments/checkout", "POST", { kind: "quote", parentId: p.parentId, serviceType: type, benefitCode: code }));
    } catch (e) {
      setQuote(null);
      setError((e as Error).message);
    }
  };
  const book = async () => {
    setBusy(true);
    setError("");
    try {
      let id = created;
      if (!id) {
        const { booking } = await call<{ booking: { id: string } }>("/api/bookings", "POST", {
          parentId: p.parentId, serviceType: type, date, time, hospitalOrLocation: place, specialNotes: notes || undefined,
          payWith: total > 0 ? payWith : "later", benefitCode: quote?.company ? code : undefined,
        });
        id = booking.id;
        setCreated(id);
      }
      if (total > 0 && payWith === "checkout") await checkout.pay({ kind: "booking", bookingId: id });
      else router.push(`/dashboard/visits/${id}`);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <div id="wizard-top" className="max-w-3xl">
      <ol className="mb-6 flex flex-wrap gap-x-6 gap-y-1 text-sm font-semibold">
        {["Choose a service", "When and where", "Check and pay"].map((t, i) => <li key={t} aria-current={step === i + 1 ? "step" : undefined} className={step === i + 1 ? "text-teal" : "text-muted"}>{i + 1}. {t}</li>)}
      </ol>

      {step === 1 && (
        <div className="space-y-7">
          {([1, 2, 3] as const).map((l) => (
            <fieldset key={l} className="min-w-0">
              <legend className="mb-2 font-semibold">{LAYERS[l].name}</legend>
              <div className="card divide-y divide-line overflow-hidden">
                {SERVICES.filter((x) => x.layer === l).map((x) => (
                  <label key={x.type} className={`flex cursor-pointer items-start gap-3 p-4 max-sm:[[data-ui-mode=senior]_&]:flex-wrap ${type === x.type ? "bg-[#dcefe9]" : "hover:bg-mist"}`}>
                    <input type="radio" name="service" className="mt-1.5 size-4 shrink-0 accent-teal" checked={type === x.type} onChange={() => setType(x.type)} />
                    <span className="flex-1"><span className="font-semibold">{x.name}</span><span className="block text-sm text-ink-2">{x.blurb}</span></span>
                    <span className="whitespace-nowrap font-mono text-sm max-sm:[[data-ui-mode=senior]_&]:basis-full max-sm:[[data-ui-mode=senior]_&]:pl-7">{x.quote ? "Free assessment" : x.type === "EMERGENCY_SUPPORT" && p.hasPlan ? "Included" : money(p.currency === "USD" ? x.usd : x.inr, p.currency)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <button type="button" className="btn btn-primary" onClick={() => setStep(2)}>Continue</button>
        </div>
      )}

      {step === 2 && (
        <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); setStep(3); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="b-date">Date</label><input id="b-date" type="date" className="field" min={istDate()} required value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div><label className="label" htmlFor="b-time">Time in India (IST)</label><input id="b-time" type="time" className="field" required value={time} onChange={(e) => setTime(e.target.value)} /></div>
          </div>
          <div>
            <label className="label" htmlFor="b-place">{atHome ? "Place" : "Hospital or clinic"}</label>
            <input id="b-place" className="field" list="hospitals" required minLength={3} value={place} onChange={(e) => setPlace(e.target.value)} />
            <datalist id="hospitals">{p.hospitals.map((h) => <option key={h} value={h} />)}</datalist>
          </div>
          <div><label className="label" htmlFor="b-notes">Anything the companion should know? (optional)</label><textarea id="b-notes" className="field" rows={3} maxLength={500} placeholder="Wheelchair at the entrance, papers to carry, questions for the doctor" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          <div className="flex gap-3"><button type="button" className="btn btn-quiet" onClick={() => setStep(1)}>Back</button><button className="btn btn-primary">Continue</button></div>
        </form>
      )}

      {step === 3 && (
        <div className="card space-y-5 p-5">
          <div><p className="text-lg font-semibold">{s.name} for {p.parentName}</p><p>{date && fmtDateTime(fromIst(date, time))}</p><p>{place}</p>{notes && <p className="text-muted">{notes}</p>}</div>
          {s.quote && <p className="rounded-lg bg-sage p-3 text-sm">The assessment is free. Ongoing care is quoted after it: {s.quote}.</p>}
          {total > 0 && (
            <>
              {p.credits > 0 && (
                <fieldset className="space-y-2">
                  <legend className="label">How would you like to pay?</legend>
                  <label className="flex min-h-[var(--tap)] items-center gap-2"><input type="radio" className="size-4 accent-teal" checked={payWith === "credit"} onChange={() => setPayWith("credit")} /> Use 1 plan visit ({p.credits} left)</label>
                  <label className="flex min-h-[var(--tap)] items-center gap-2"><input type="radio" className="size-4 accent-teal" checked={payWith === "checkout"} onChange={() => setPayWith("checkout")} /> Pay {money(total, p.currency)} now</label>
                </fieldset>
              )}
              {payWith === "checkout" && (
                <div>
                  <label className="label" htmlFor="b-code">Employer benefit code (optional)</label>
                  <div className="flex gap-2"><input id="b-code" className="field uppercase" value={code} onChange={(e) => { setCode(e.target.value); setQuote(null); }} disabled={!!created} /><button type="button" className="btn btn-quiet" disabled={!code.trim() || !!created} onClick={() => void applyCode()}>Apply</button></div>
                  {quote?.company && <p role="status" className="mt-2 text-sm font-semibold text-teal">{quote.percent}% off from {quote.company}</p>}
                </div>
              )}
              <p className="flex items-baseline justify-between border-t border-line pt-4"><span className="font-semibold">Total</span><span className="font-mono text-2xl font-semibold">{payWith === "credit" ? "1 visit" : <>{quote && quote.amount < quote.base && <s className="mr-2 text-base font-normal text-muted">{money(quote.base, p.currency)}</s>}{money(total, p.currency)}</>}</span></p>
            </>
          )}
          <ErrorNote>{error || checkout.error}</ErrorNote>
          {created && <p className="text-sm">The visit is saved but not paid yet.</p>}
          <div className="flex flex-wrap gap-3">{!created && <button type="button" className="btn btn-quiet" onClick={() => setStep(2)}>Back</button>}<button type="button" className="btn btn-primary" disabled={busy || checkout.busy} onClick={() => void book()}>{total > 0 && payWith === "checkout" ? `Pay ${money(total, p.currency)}` : "Confirm booking"}</button></div>
        </div>
      )}
      {checkout.dialog}
    </div>
  );
}
