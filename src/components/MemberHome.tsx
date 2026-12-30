"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, CalendarHeart, CalendarPlus, ChevronRight, LayoutGrid, MessageCircle, Mic, PhoneCall, Pill } from "lucide-react";
import type { MedView } from "@/lib/meds";
import { BRAND } from "@/lib/catalog";
import type { Switches } from "@/lib/features";
import { slotsOf } from "@/lib/reminder-times";
import { PhoneReminders } from "./NativeApp";
import { fmtDayLong, fmtTime, istDate } from "@/lib/format";
import { Avatar } from "./bits";
import { openAgent } from "./AgentWidget";
import { ChaiRadio, type ChaiProps } from "./ChaiRadio";
import { CheckIn } from "./CheckIn";
import { ParentSwitcher } from "./ParentSwitcher";
import { StampReview } from "./Reviews";
import { YaadeinRecorder } from "./Yaadein";
import { MedList } from "./MedList";
import { ScamForm } from "./ScamForm";

export interface MemberHomeProps {
  parentId: string;
  name: string;
  /** Morning, afternoon or evening, worked out on the server so it is India's. */
  greeting: string;
  /** Who is told about the check-in. Empty when the member pays for themself. */
  family: string | null;
  others: { id: string; name: string }[];
  on: Switches;
  meds: MedView[];
  chai: Omit<ChaiProps, "parentId">;
  review: { bookingId: string; companion: string; when: string } | null;
  yaadein: { prompt: string; canTranslate: boolean };
  /** A number that a person answers. Without one the button writes to the care manager. */
  callNumber: string | null;
  asked: { id: string; what: string; when: string; no: boolean }[];
  visit: { id: string; when: string; where: string; service: string; companion: { name: string; phone: string | null; qualification: string; photo: string | null } | null; status: string; code: string | null; eta: string | null; note: string | null } | null;
}
const VIEWS = ["visit", "medicines", "scam", "yaadein"] as const;
type View = (typeof VIEWS)[number] | "home";

const dayWord = (when: string) => { const d = istDate(new Date(when)); return d === istDate() ? "Today" : d === istDate(new Date(Date.now() + 864e5)) ? "Tomorrow" : fmtDayLong(when); };

/** The member's own screen. Everything for today fits here without scrolling, and nothing is more than one tap away. */
export function MemberHome(p: MemberHomeProps) {
  const [view, setView] = useState<View>("home");
  // The view lives in the address bar, so the phone's own back button works.
  // Only an address change moves the view: a refresh of the page's data must never throw someone out of what they are reading.
  const { scam_shield: scam, yaadein } = p.on;
  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1) as (typeof VIEWS)[number];
      setView(VIEWS.includes(h) && !(h === "scam" && !scam) && !(h === "yaadein" && !yaadein) ? h : "home");
      window.scrollTo(0, 0);
    };
    read();
    window.addEventListener("hashchange", read);
    window.addEventListener("popstate", read);
    return () => { window.removeEventListener("hashchange", read); window.removeEventListener("popstate", read); };
  }, [scam, yaadein]);
  const left = p.meds.filter((m) => !m.taken).length;

  if (view !== "home")
    return (
      <div className="mx-auto max-w-2xl px-4 py-5">
        <a href="#home" className="btn btn-quiet mb-5 w-full !justify-start text-[22px]"><ArrowLeft size={28} aria-hidden /> Back</a>
        {view === "medicines" && <><h1 className="mb-4 text-[32px] font-bold leading-tight">Today&rsquo;s medicines</h1><MedList meds={p.meds} big /><PhoneReminders slots={slotsOf(p.meds)} /></>}
        {view === "scam" && <><h1 className="mb-2 text-[32px] font-bold leading-tight">Is this call or message real?</h1><p className="mb-5">Tell us what they said. Do not pay or share any code while you wait.</p><ScamForm parentId={p.parentId} /></>}
        {view === "yaadein" && <><h1 className="mb-4 text-[32px] font-bold leading-tight">Yaadein, your voice postcard</h1><YaadeinRecorder parentId={p.parentId} {...p.yaadein} /></>}
        {view === "visit" && (
          <>
            <h1 className="mb-4 text-[32px] font-bold leading-tight">Your next visit</h1>
            {p.visit ? (
              <div className="card space-y-4 p-5">
                <p className="text-[28px] font-bold leading-snug">{fmtDayLong(p.visit.when)}<br />{fmtTime(p.visit.when)}</p>
                <p>{p.visit.service}<br />{p.visit.where}</p>
                {p.visit.companion ? (
                  <>
                    {p.visit.status === "EN_ROUTE" && <p className="rounded-lg bg-sage p-4 font-bold">On the way to you now.{p.visit.eta && ` Expected by ${p.visit.eta}.`}</p>}
                    {p.visit.note && <p className="rounded-lg bg-clay-soft p-4">{p.visit.note}</p>}
                    <div className="flex items-center gap-4"><Avatar name={p.visit.companion.name} photo={p.visit.companion.photo} big /><p><strong className="text-[26px]">{p.visit.companion.name}</strong><br />{p.visit.companion.qualification}</p></div>
                    {p.visit.code && <p className="rounded-lg bg-sage p-4">When they are at your door, tell them this number: <strong className="block font-mono text-[40px] tracking-[0.2em]">{p.visit.code}</strong></p>}
                    {p.visit.companion.phone && <a href={`tel:${p.visit.companion.phone.replace(/\s/g, "")}`} className="btn btn-primary min-h-[76px] w-full text-[24px]"><PhoneCall size={30} aria-hidden /> Call {p.visit.companion.name.split(" ")[0]}</a>}
                  </>
                ) : <p className="rounded-lg bg-sage p-4">We are choosing your helper. We will tell you their name soon.</p>}
                <Link href={`/dashboard/visits/${p.visit.id}`} className="btn btn-quiet min-h-[64px] w-full">Change or cancel</Link>
              </div>
            ) : <div className="card space-y-4 p-5"><p>No visit is booked.</p><Link href="/dashboard/book" className="btn btn-primary min-h-[76px] w-full text-[24px]"><CalendarPlus size={30} aria-hidden /> Book a helper</Link></div>}
          </>
        )}
      </div>
    );

  const row = "flex min-h-[72px] items-center gap-4 px-4 py-3 hover:bg-sage";
  const v = p.visit, who = v?.companion;
  return (
    <div className="mx-auto max-w-2xl space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><h1 className="display text-[36px]">{p.greeting}, {p.name}</h1><p>{fmtDayLong(new Date())}</p></div>
        <ParentSwitcher parents={p.others} current={p.parentId} />
      </div>

      <section aria-label="Today" className="card divide-y-2 divide-line overflow-hidden">
        <a href="#visit" className={row}>
          {who ? <Avatar name={who.name} photo={who.photo} /> : <CalendarHeart size={34} className="shrink-0 text-teal" aria-hidden />}
          <span className="min-w-0 flex-1">
            {v ? <>
              <strong className="block text-[21px] leading-snug">{v.status === "EN_ROUTE" ? `${who?.name.split(" ")[0] ?? "Your helper"} is on the way` : v.status === "IN_PROGRESS" ? `${who?.name.split(" ")[0] ?? "Your helper"} is with you` : `${dayWord(v.when)}, ${fmtTime(v.when).replace(" ", "\u00a0")}`}</strong>
              <span className="block">{who && !["EN_ROUTE", "IN_PROGRESS"].includes(v.status) ? `${who.name.split(" ")[0]}, ` : ""}{v.where}</span>
              {v.code && <span className="block">Door number: <strong className="font-mono text-[22px] tracking-[0.12em]">{v.code}</strong></span>}
            </> : <strong className="text-[21px]">No visit booked</strong>}
          </span>
          <ChevronRight size={26} className="shrink-0" aria-hidden />
        </a>
        <a href="#medicines" className={row}>
          <Pill size={34} className="shrink-0 text-teal" aria-hidden />
          <span className="flex-1"><strong className="block text-[21px] leading-snug">{!p.meds.length ? "No medicines on your list" : left ? `${left} ${left === 1 ? "medicine" : "medicines"} left today` : "All medicines taken"}</strong></span>
          <ChevronRight size={26} className="shrink-0" aria-hidden />
        </a>
        {p.asked.map((a) => <p key={a.id} className="px-4 py-3">{a.no ? <><strong>{p.family ?? "Your family"} said not now:</strong> {a.what}, {a.when}.</> : <><strong>Waiting for {p.family ?? "your family"}:</strong> {a.what}, {a.when}.</>}</p>)}
      </section>

      {p.on.radio ? <ChaiRadio parentId={p.parentId} {...p.chai} /> : <CheckIn parentId={p.parentId} done={p.chai.done} family={p.family} />}
      <Link href="/dashboard/book" className="btn btn-quiet min-h-[76px] w-full !text-[24px]"><CalendarPlus size={32} className="text-teal" aria-hidden /> Book a helper</Link>
      <div className="grid grid-cols-2 gap-3">
        {p.callNumber
          ? <a href={`tel:${p.callNumber.replace(/\s/g, "")}`} className="btn btn-quiet min-h-[76px] !px-2 !text-[20px]"><PhoneCall size={28} className="shrink-0 text-teal" aria-hidden /> Call {BRAND}</a>
          : <Link href="/dashboard/care" className="btn btn-quiet min-h-[76px] !px-2 !text-[20px]"><MessageCircle size={28} className="shrink-0 text-teal" aria-hidden /> Write to us</Link>}
        <Link href="/dashboard/more" className="btn btn-quiet min-h-[76px] !px-2 !text-[20px]"><LayoutGrid size={28} className="shrink-0 text-teal" aria-hidden /> More</Link>
      </div>
      {p.on.assistant && <button type="button" onClick={() => openAgent(true)} className="btn btn-quiet min-h-[64px] w-full !text-[20px]"><Mic size={28} className="text-teal" aria-hidden /> Talk to the assistant</button>}
      {p.review && <StampReview key={p.review.bookingId} {...p.review} />}
    </div>
  );
}
