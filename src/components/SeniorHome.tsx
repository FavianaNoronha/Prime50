"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, CalendarHeart, CassetteTape, FolderHeart, HandHeart, Landmark, Mic, PhoneCall, Pill, ShieldAlert, Siren } from "lucide-react";
import type { MedView } from "@/lib/meds";
import { slotsOf } from "@/lib/reminder-times";
import { PhoneReminders } from "./NativeApp";
import { fmtDayLong, fmtTime } from "@/lib/format";
import { Scene } from "./Scene";
import { Avatar } from "./bits";
import { ChaiRadio, type ChaiProps } from "./ChaiRadio";
import { ClickToggle } from "./ClickSound";
import { StampReview } from "./Reviews";
import { YaadeinRecorder } from "./Yaadein";
import { MedList } from "./MedList";
import { ScamForm } from "./ScamForm";
import { SosButton } from "./Sos";
import { openAgent } from "./AgentWidget";

export interface SeniorProps {
  own: boolean; // the member holds this phone
  parentId: string;
  name: string;
  meds: MedView[];
  chai: Omit<ChaiProps, "parentId">;
  review: { bookingId: string; companion: string; when: string } | null;
  yaadein: { prompt: string; canTranslate: boolean };
  contactName: string | null;
  contactPhone: string | null;
  visit: { id: string; when: string; where: string; service: string; companion: { name: string; phone: string | null; qualification: string; photo: string | null } | null; status: string; code: string | null; eta: string | null; note: string | null } | null;
}
type View = "home" | "visit" | "medicines" | "scam" | "yaadein";

/** 50+ Easy Mode: one column, nothing more than one tap deep. */
export function SeniorHome(p: SeniorProps) {
  const [view, setView] = useState<View>("home");
  // The view lives in the address bar, so the phone's own back button works.
  useEffect(() => {
    const read = () => { const h = location.hash.slice(1); setView(h === "visit" || h === "medicines" || h === "scam" || h === "yaadein" ? h : "home"); window.scrollTo(0, 0); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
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
                ) : <p className="rounded-lg bg-sage p-4">We are choosing your companion. We will tell you their name soon.</p>}
                <Link href={`/dashboard/visits/${p.visit.id}`} className="btn btn-quiet min-h-[64px] w-full">Change or cancel</Link>
              </div>
            ) : (
              <div className="card space-y-4 p-5"><p>No visit is booked.</p><button type="button" className="btn btn-primary min-h-[76px] w-full text-[24px]" onClick={() => openAgent()}><Mic size={30} aria-hidden /> Ask to book one</button></div>
            )}
          </>
        )}
      </div>
    );

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-5">
      <div className="relative isolate overflow-hidden rounded-[22px] border-2 border-ink bg-sky"><h1 className="display px-4 pt-4 text-[42px]">Namaste, {p.name}</h1><Scene className="-mt-5 -z-10 relative h-[180px] w-full" /></div>
      <ChaiRadio parentId={p.parentId} {...p.chai} />
      <button type="button" onClick={() => openAgent(true)} className="tile !min-h-[132px] !gap-5 !bg-teal text-white hover:!bg-teal-deep">
        <span className="flex size-20 shrink-0 items-center justify-center rounded-full bg-white text-teal"><Mic size={44} aria-hidden /></span>
        <span><strong className="block text-[28px] leading-tight">Talk to your helper</strong><span className="mt-1 block">Tap and speak. Book a visit, or ask anything.</span></span>
      </button>
      <a href="#visit" className="tile"><span aria-hidden className="tile-icon bg-teal"><CalendarHeart size={38} /></span><span><strong className="block text-[24px] leading-tight">Your next visit</strong><span>{p.visit ? `${fmtDayLong(p.visit.when)}, ${fmtTime(p.visit.when)}` : "Nothing booked"}</span></span></a>
      {p.review && <StampReview key={p.review.bookingId} {...p.review} />}
      <a href="#medicines" className="tile"><span aria-hidden className="tile-icon bg-teal"><Pill size={38} /></span><span><strong className="block text-[24px] leading-tight">Today&rsquo;s medicines</strong><span>{!p.meds.length ? "None on your list" : left ? `${left} left to take` : "All taken"}</span></span></a>
      <Link href="/dashboard/documents" className="tile"><span aria-hidden className="tile-icon bg-teal"><FolderHeart size={38} /></span><span><strong className="block text-[24px] leading-tight">My papers</strong><span>Reports, prescriptions and insurance</span></span></Link>
      <Link href="/dashboard/care" className="tile"><span aria-hidden className="tile-icon bg-teal"><HandHeart size={38} /></span><span><strong className="block text-[24px] leading-tight">My care manager</strong><span>Ask a question</span></span></Link>
      <a href="#yaadein" className="tile"><span aria-hidden className="tile-icon bg-clay"><CassetteTape size={38} /></span><span><strong className="block text-[24px] leading-tight">Yaadein</strong><span>Record a memory for the family</span></span></a>
      <a href="#scam" className="tile"><span aria-hidden className="tile-icon bg-clay"><ShieldAlert size={38} /></span><span><strong className="block text-[24px] leading-tight">Check a suspicious call</strong><span>Or a message that feels wrong</span></span></a>
      <Link href="/dashboard/benefits" className="tile"><span aria-hidden className="tile-icon bg-teal"><Landmark size={38} /></span><span><strong className="block text-[24px] leading-tight">Government help</strong><span>Health card, pension and helpline</span></span></Link>
      <div className="flex flex-wrap items-center justify-center gap-x-6"><ClickToggle /><Link href="/help" className="link inline-flex min-h-[60px] items-center">Help and complaints</Link><Link href="/account" className="link inline-flex min-h-[60px] items-center">My account</Link></div>
      <SosButton parentId={p.parentId} contactName={p.contactName} contactPhone={p.contactPhone} own={p.own} className="tile sticky bottom-3 z-10 !gap-5 !bg-sos text-white shadow-lg hover:!bg-[#7f1d1d] sm:!min-h-[110px]">
        <Siren size={44} className="shrink-0" aria-hidden /><span><strong className="block text-[28px] leading-tight">Emergency SOS</strong><span className="hidden sm:inline">Alerts our team and {p.contactName?.split(" ")[0] ?? "your family"}</span></span>
      </SosButton>
    </div>
  );
}
