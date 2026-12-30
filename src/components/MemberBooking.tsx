"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, HeartHandshake, ShoppingBag, Stethoscope, type LucideIcon } from "lucide-react";
import type { ServiceType } from "@prisma/client";
import { visitTimeProblem } from "@/lib/booking-rules";
import { money, fmtDay, fmtDayLong, fmtTime, fromIst, istDate } from "@/lib/format";
import { service } from "@/lib/catalog";
import { call } from "@/lib/client";
import { BookingWizard, type WizardProps } from "./BookingWizard";
import { hasVisit, keepVisit } from "./FirstVisitForm";
import { ErrorNote } from "./bits";

type Kind = { type: ServiceType; icon: LucideIcon; title: string; line: string; ask: string; places: string[]; notes?: string[] };
const KINDS: Kind[] = [
  { type: "OPD_ESCORT", icon: Stethoscope, title: "Go to the doctor", line: "Someone takes you and brings you home", ask: "Which doctor or hospital?", places: [] },
  { type: "LIFE_ADMIN_ERRAND", icon: ShoppingBag, title: "Medicines or an errand", line: "The pharmacy, the bank, a bill", ask: "What do you need?", places: ["Pharmacy: buy my medicines", "Bank work", "Pay a bill", "Post office"] },
  { type: "SOCIAL_MOBILITY", icon: HeartHandshake, title: "Company for an outing", line: "A walk, a temple, a family function", ask: "Where would you like to go?", places: ["A walk near home", "A temple, church or mosque", "To see a friend or family"] },
];
const TIMES = ["09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00"];
const day = (n: number) => istDate(new Date(Date.now() + n * 864e5));
const free = (type: ServiceType, d: string, t: string) => !visitTimeProblem(type, new Date(fromIst(d, t).getTime() - 90 * 60_000));

/** Booking for the member's own hands: one question at a time, with answers to tap. A plan visit is booked at once. Anything that costs extra goes to the family, or to the payment page when the member pays for themself. */
export function MemberBooking({ pays, family, ...w }: WizardProps & { pays: boolean; family: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<Kind | null>(null);
  const [place, setPlace] = useState(""), [doctor, setDoctor] = useState("");
  const [other, setOther] = useState(false), [text, setText] = useState("");
  const [date, setDate] = useState(""), [time, setTime] = useState(""), [later, setLater] = useState(false);
  const [full, setFull] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "asked">("idle");
  const [error, setError] = useState("");
  const head = useRef<HTMLHeadingElement>(null), first = useRef(true);
  // A visit prepared in the guide on the front page is already complete, so it goes straight to the last step.
  useEffect(() => { if (hasVisit()) setFull(true); }, []);
  useEffect(() => { if (first.current) { first.current = false; return; } window.scrollTo({ top: 0 }); head.current?.focus(); }, [step, state]);

  if (full) return <BookingWizard {...w} />;
  const kinds = KINDS.filter((k) => w.services.includes(k.type));
  const covered = w.credits >= 1, at = date && time ? fromIst(date, time) : null;
  const big = "btn btn-quiet min-h-[72px] w-full !justify-start !text-left !text-[21px]";
  const back = () => { setError(""); setOther(false); setLater(false); setStep(step - 1); };
  const Head = ({ children }: { children: ReactNode }) => (
    <>{step > 0 && state === "idle" && <button type="button" className="btn btn-quiet mb-3" onClick={back}><ArrowLeft size={24} aria-hidden /> Back</button>}<h2 ref={head} tabIndex={-1} className="mb-4 text-[28px] font-bold leading-tight outline-none">{children}</h2></>
  );
  const goTo = (where: string, who = "") => { setPlace(where); setDoctor(who); setOther(false); setStep(2); };

  if (state === "asked") return (
    <div className="max-w-2xl"><Head>We have asked {family ?? "your family"}</Head>
      <p className="mb-5 text-[21px]">This visit is not covered by a plan, so {family ?? "your family"} needs to say yes. You will see the answer on your home page.</p>
      <button type="button" className="btn btn-primary min-h-[72px] w-full !text-[22px]" onClick={() => router.push("/parent")}>Done</button></div>
  );

  const confirm = async () => {
    if (!kind) return;
    setError("");
    const visit = { serviceType: kind.type, date, time, place };
    if (!covered && pays) { keepVisit({ ...visit, ride: "HELPER" }); setFull(true); return; }
    setState("busy");
    try {
      if (covered) {
        const { booking } = await call<{ booking: { id: string } }>("/api/bookings", "POST", { parentId: w.parentId, serviceType: kind.type, date, time, hospitalOrLocation: place, doctorName: doctor || undefined, ride: "HELPER", vehicle: "CAB", payWith: "credit" });
        router.push(`/dashboard/visits/${booking.id}`);
      } else {
        await call("/api/visit-requests", "POST", { parentId: w.parentId, ...visit });
        setState("asked");
        router.refresh();
      }
    } catch (e) { setError((e as Error).message); setState("idle"); }
  };

  return (
    <div className="max-w-2xl">
      {step === 0 && <><Head>What do you need?</Head><div className="space-y-3">{kinds.map((k) => (
        <button key={k.type} type="button" className="btn btn-quiet min-h-[92px] w-full !justify-start gap-4 !text-left" onClick={() => { setKind(k); setStep(1); }}>
          <k.icon size={38} className="shrink-0 text-teal" aria-hidden /><span><strong className="block text-[22px] leading-snug">{k.title}</strong><span className="font-normal">{k.line}</span></span>
        </button>))}</div></>}

      {step === 1 && kind && <><Head>{kind.ask}</Head>
        {!other && <div className="space-y-3">
          {kind.type === "OPD_ESCORT" && w.doctors.map((d) => <button key={d.id} type="button" className={big} onClick={() => goTo(d.clinic, d.name)}><span><strong className="block">{d.name}</strong><span className="font-normal">{d.clinic}</span></span></button>)}
          {(kind.type === "OPD_ESCORT" ? [...new Set([w.preferred, ...w.hospitals].filter((h): h is string => !!h))].filter((h) => !w.doctors.some((d) => d.clinic === h)).slice(0, w.doctors.length ? 2 : 4) : kind.places).map((h) => <button key={h} type="button" className={big} onClick={() => goTo(h)}>{h}</button>)}
          <button type="button" className={big} onClick={() => setOther(true)}>Somewhere else</button>
        </div>}
        {other && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); goTo(text.trim()); }}><label className="label" htmlFor="mb-place">{kind.type === "OPD_ESCORT" ? "Name of the doctor or hospital" : "Tell us where, or what for"}</label><input id="mb-place" className="field" required minLength={3} maxLength={160} value={text} onChange={(e) => setText(e.target.value)} /><button className="btn btn-primary min-h-[72px] w-full !text-[22px]">Next</button></form>}
      </>}

      {step === 2 && kind && <><Head>Which day?</Head><div className="grid grid-cols-2 gap-3">
        {[0, 1, 2, 3, 4, 5, 6].filter((n) => TIMES.some((t) => free(kind.type, day(n), t))).map((n) => <button key={n} type="button" className="btn btn-quiet min-h-[72px] !text-[21px]" onClick={() => { setDate(day(n)); setStep(3); }}>{n === 0 ? "Today" : n === 1 ? "Tomorrow" : fmtDay(fromIst(day(n), "12:00"))}</button>)}
        {!later && <button type="button" className="btn btn-quiet min-h-[72px] !text-[21px]" onClick={() => setLater(true)}>A later day</button>}</div>
        {later && <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); setStep(3); }}><label className="label" htmlFor="mb-date">Choose the day</label><input id="mb-date" type="date" className="field" required min={day(0)} max={day(179)} value={date} onChange={(e) => setDate(e.target.value)} /><button className="btn btn-primary min-h-[72px] w-full !text-[22px]">Next</button></form>}
      </>}

      {step === 3 && kind && <><Head>What time should we come?</Head><p className="mb-3">{fmtDayLong(fromIst(date, "12:00"))}</p><div className="grid grid-cols-2 gap-3">{TIMES.filter((t) => free(kind.type, date, t)).map((t) => <button key={t} type="button" className="btn btn-quiet min-h-[72px] !text-[22px]" onClick={() => { setTime(t); setStep(4); }}>{fmtTime(fromIst(date, t))}</button>)}</div></>}

      {step === 4 && kind && at && <><Head>Is this right?</Head>
        <div className="card mb-3 space-y-1.5 p-4 text-[20px]"><p><strong>{kind.title}</strong></p><p>{doctor ? `${doctor}, ` : ""}{place}</p><p><strong>{fmtDayLong(at)}, {fmtTime(at)}</strong></p>
          <p className="border-t-2 border-line pt-3">{covered ? `Uses 1 of your ${w.credits} plan visits.` : `${money(w.currency === "USD" ? service(kind.type).usd : service(kind.type).inr, w.currency)}. ${pays ? "You pay on the next page." : `${family ?? "Your family"} will be asked first.`}`}</p>
          <p className="text-[18px]">If you need a cab or auto, your helper books it. The exact fare is paid separately.</p></div>
        <ErrorNote>{error}</ErrorNote>
        <button type="button" className="btn btn-primary mt-3 min-h-[76px] w-full !text-[24px]" disabled={state === "busy"} onClick={() => void confirm()}>{state === "busy" ? "One moment" : covered ? "Yes, book it" : pays ? "Yes, go to payment" : `Ask ${family ?? "my family"}`}</button></>}
    </div>
  );
}
