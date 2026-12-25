"use client";
import { useEffect, useState } from "react";
import { ArrowLeft, CalendarHeart, Mic, PhoneCall, Pill, ShieldAlert, Siren } from "lucide-react";
import type { MedView } from "@/lib/meds";
import { fmtDayLong, fmtTime } from "@/lib/format";
import { Avatar } from "./bits";
import { MedList } from "./MedList";
import { ScamForm } from "./ScamForm";
import { SosButton } from "./Sos";
import { openAgent } from "./AgentWidget";

export interface SeniorProps {
  parentId: string;
  name: string;
  meds: MedView[];
  contactName: string | null;
  contactPhone: string | null;
  visit: { id: string; when: string; where: string; service: string; companion: { name: string; phone: string | null; qualification: string } | null; status: string } | null;
}
type View = "home" | "visit" | "medicines" | "scam";

/** 50+ Easy Mode: five things, nothing nested more than one tap deep. */
export function SeniorHome(p: SeniorProps) {
  const [view, setView] = useState<View>("home");
  // The view lives in the address bar, so the phone's own back button works.
  useEffect(() => {
    const read = () => { const h = location.hash.slice(1); setView(h === "visit" || h === "medicines" || h === "scam" ? h : "home"); window.scrollTo(0, 0); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const left = p.meds.filter((m) => !m.taken).length;

  if (view !== "home")
    return (
      <div className="mx-auto max-w-2xl px-4 py-5">
        <a href="#home" className="btn btn-quiet mb-5 w-full !justify-start text-[22px]"><ArrowLeft size={28} aria-hidden /> Back</a>
        {view === "medicines" && <><h1 className="mb-4 text-[32px] font-bold leading-tight">Today&rsquo;s medicines</h1><MedList meds={p.meds} big /></>}
        {view === "scam" && <><h1 className="mb-2 text-[32px] font-bold leading-tight">Is this call or message real?</h1><p className="mb-5">Tell us what they said. Do not pay or share any code while you wait.</p><ScamForm parentId={p.parentId} /></>}
        {view === "visit" && (
          <>
            <h1 className="mb-4 text-[32px] font-bold leading-tight">Your next visit</h1>
            {p.visit ? (
              <div className="card space-y-4 p-5">
                <p className="text-[28px] font-bold leading-snug">{fmtDayLong(p.visit.when)}<br />{fmtTime(p.visit.when)}</p>
                <p>{p.visit.service}<br />{p.visit.where}</p>
                {p.visit.companion ? (
                  <>
                    <div className="flex items-center gap-4"><Avatar name={p.visit.companion.name} big /><p><strong className="text-[26px]">{p.visit.companion.name}</strong><br />{p.visit.companion.qualification}</p></div>
                    {p.visit.companion.phone && <a href={`tel:${p.visit.companion.phone.replace(/\s/g, "")}`} className="btn btn-primary min-h-[76px] w-full text-[24px]"><PhoneCall size={30} aria-hidden /> Call {p.visit.companion.name.split(" ")[0]}</a>}
                  </>
                ) : <p className="rounded-lg bg-sage p-4">We are choosing your companion. We will tell you their name soon.</p>}
              </div>
            ) : (
              <div className="card space-y-4 p-5"><p>No visit is booked.</p><button type="button" className="btn btn-primary min-h-[76px] w-full text-[24px]" onClick={() => openAgent()}><Mic size={30} aria-hidden /> Ask to book one</button></div>
            )}
          </>
        )}
      </div>
    );

  const card = "flex min-h-[92px] w-full items-center gap-4 rounded-[16px] border-2 border-ink bg-white px-5 py-3 text-left hover:bg-sage";
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-5">
      <h1 className="text-[30px] font-bold leading-tight">Namaste, {p.name}</h1>
      <button type="button" onClick={() => openAgent(true)} className="flex min-h-[132px] w-full cursor-pointer items-center gap-5 rounded-[16px] bg-teal px-5 py-4 text-left text-white hover:bg-teal-deep">
        <span className="flex size-20 shrink-0 items-center justify-center rounded-full bg-white text-teal"><Mic size={44} aria-hidden /></span>
        <span><strong className="block text-[28px] leading-tight">Talk to your helper</strong><span className="mt-1 block">Tap and speak. Book a visit, or ask anything.</span></span>
      </button>
      <a href="#visit" className={card}><CalendarHeart size={44} className="shrink-0 text-teal" aria-hidden /><span><strong className="block text-[24px] leading-tight">Your next visit</strong><span>{p.visit ? `${fmtDayLong(p.visit.when)}, ${fmtTime(p.visit.when)}` : "Nothing booked"}</span></span></a>
      <a href="#medicines" className={card}><Pill size={44} className="shrink-0 text-teal" aria-hidden /><span><strong className="block text-[24px] leading-tight">Today&rsquo;s medicines</strong><span>{!p.meds.length ? "None on your list" : left ? `${left} left to take` : "All taken"}</span></span></a>
      <a href="#scam" className={card}><ShieldAlert size={44} className="shrink-0 text-clay" aria-hidden /><span><strong className="block text-[24px] leading-tight">Check a suspicious call</strong><span>Or a message that feels wrong</span></span></a>
      <SosButton parentId={p.parentId} contactName={p.contactName} contactPhone={p.contactPhone} className="sticky bottom-3 z-10 flex min-h-[84px] sm:min-h-[110px] w-full cursor-pointer items-center gap-5 rounded-[16px] bg-sos px-5 py-3 shadow-lg text-left text-white hover:bg-[#7f1d1d]">
        <Siren size={44} className="shrink-0" aria-hidden /><span><strong className="block text-[28px] leading-tight">Emergency SOS</strong><span className="hidden sm:inline">Alerts our team and {p.contactName?.split(" ")[0] ?? "your family"}</span></span>
      </SosButton>
    </div>
  );
}
