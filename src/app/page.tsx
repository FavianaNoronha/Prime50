import Link from "next/link";
import { BadgeCheck, FileCheck2, RefreshCw, Stethoscope } from "lucide-react";
import { BRAND, LAYERS, SERVICES } from "@/lib/catalog";
import { money } from "@/lib/format";
import { cardQr } from "@/lib/qr";
import { GuideIntro } from "@/components/GuideWidget";
import { FatherAndDaughter } from "@/components/People";
import { Scene } from "@/components/Scene";
import { MemberCard } from "@/components/MemberCard";
import { Estimator } from "@/components/landing/Estimator";
import { Moments } from "@/components/landing/Moments";
import { UiPreview } from "@/components/landing/UiPreview";
import { PartnerInquiry } from "@/components/landing/PartnerInquiry";
import { offered } from "@/lib/features";
import { switchesFor } from "@/lib/switches";

const SAMPLE = {
  fullName: "Your name here", memberCardNumber: "P50-GOA-0050", bloodGroup: "B+", allergies: "Penicillin", preferredHospital: "Your choice",
  emergencyContactName: "Your person", emergencyContactPhone: "", city: "NORTH_GOA_PANJIM_PORVORIM" as const, is50PlusVerified: true, chronicConditions: "Sample card",
};

const VISIT = [
  ["9:20", "Savio is on the way to your father."],
  ["9:50", "Checked in at the hospital. Token 14, two ahead."],
  ["11:35", "With the doctor now. I am taking notes."],
  ["1:10", "Home, lunch served, medicines bought."],
  ["1:45", "Report ready: BP 132/84. One new medicine, only when the knee hurts. Next review in 30 days."],
];

export default async function Page() {
  const on = await switchesFor(), services = SERVICES.filter((s) => offered(on, s.type)), layers = ([1, 2, 3] as const).filter((l) => services.some((s) => s.layer === l));
  const qr = await cardQr(SAMPLE);
  return (
    <>
      <section className="hero relative isolate overflow-hidden bg-sky">
        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-6 pt-12 lg:pb-20 lg:pt-16">
          <div className="max-w-[33rem]">
            <h1 className="display text-[3.4rem] sm:text-7xl">If you&rsquo;re 50+, you&rsquo;re eligible.</h1>
            <p className="mt-5 max-w-[31rem] text-lg text-ink">You spent fifty years taking care of everyone else. {BRAND} is the club that takes the hospital queues, medicine runs and bank errands off your day, and keeps your children in the loop wherever they live.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#eligible" className="btn btn-primary">Check eligibility and prices</a>
              <Link href="/register" className="btn btn-quiet">Set it up for a parent</Link>
            </div>
            <GuideIntro />
          </div>
        </div>
        <Scene className="hero-scene" />
      </section>
      <p className="bg-teal-deep px-4 py-3 text-center font-semibold text-white">Now open in Gachibowli, Kondapur, HITEC City and Madhapur, Hyderabad. Mangalore and North Goa are next.</p>

      <section id="eligible" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="display text-4xl sm:text-5xl">Are they eligible? What does it cost?</h2>
        <p className="mb-6 mt-3 max-w-prose text-ink-2">Fifty is the only requirement. Try one visit first. Plans can be cancelled any month.</p>
        <Estimator on={on} />
      </section>

      <section className="bg-teal-deep text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <h2 className="display text-4xl sm:text-6xl">You cannot take leave for every check-up. We can go.</h2>
            <p className="mt-5 max-w-prose text-lg text-white/90">A trained companion who speaks the family&rsquo;s language collects your parent, waits in the queue, listens to the doctor and brings everyone home. You get the update as it happens and a clear English report the same day.</p>
            <p className="mt-4 max-w-prose text-lg text-white/90">The companion checks every medicine and dose against the prescription before the report reaches you.</p>
          </div>
          <figure className="mx-auto w-full max-w-md">
            <div className="rounded-[34px] bg-ink p-3 shadow-2xl shadow-black/40">
              <div className="overflow-hidden rounded-[24px] bg-sky text-ink">
                <p className="flex items-center gap-3 bg-white px-4 py-3 font-semibold"><span aria-hidden className="display flex size-10 items-center justify-center rounded-full bg-marigold text-xl">S</span><span>Dad&rsquo;s hospital visit</span></p>
                <ol className="space-y-3 p-4">
                  {VISIT.map(([t, m]) => <li key={t} className="w-fit max-w-[92%] rounded-2xl rounded-tl-sm bg-white px-4 py-2.5"><p>{m}</p><time className="block text-right font-mono text-[13px] text-muted">{t}</time></li>)}
                </ol>
              </div>
            </div>
            <figcaption className="mt-3 text-center text-sm text-white/85">Example of the updates a family receives.</figcaption>
          </figure>
        </div>
      </section>

      <section className="overflow-hidden bg-marigold">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 lg:grid-cols-[1fr_1.1fr] lg:py-20">
          <div className="mx-auto w-full max-w-md lg:-rotate-3"><div className="rounded-[22px] shadow-2xl shadow-ink/30"><MemberCard p={SAMPLE} qr={qr} /></div></div>
          <div>
            <h2 className="display text-4xl sm:text-6xl">One card says who you are and who to call</h2>
            <p className="mt-5 max-w-prose text-lg">Blood group, allergies, hospital and your person are on the front, and behind a code that a nurse can scan. Keep it on the phone, or print it for the purse.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16"><UiPreview /></section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="display text-4xl sm:text-5xl">What a companion can do</h2>
          <div className={`mt-8 grid gap-10 ${layers.length > 2 ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
            {layers.map((l) => (
              <div key={l}>
                <h3 className="display text-3xl text-teal">{LAYERS[l].name}</h3>
                <p className="mb-4 text-sm text-muted">{LAYERS[l].line}</p>
                <ul>
                  {services.filter((s) => s.layer === l).map((s) => (
                    <li key={s.type} className="border-t border-line py-4">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="font-semibold">{s.name}</p>
                        {!s.quote && <p className="whitespace-nowrap font-mono text-sm">{money(s.inr, "INR")} <span className="text-muted">/ {money(s.usd, "USD")}</span></p>}
                      </div>
                      <p className="mt-1 text-sm text-ink-2">{s.blurb}</p>
                      {s.quote && <p className="mt-1 font-mono text-sm">{s.quote}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-sage"><div className="mx-auto max-w-6xl px-4 py-16 lg:py-20"><div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6"><div className="max-w-[34rem] sm:pb-10"><h2 className="display text-4xl sm:text-6xl">For the days between visits</h2><p className="mt-4 text-lg">Living in another city should not mean guessing how they are. These small things keep you in each other&rsquo;s day.</p></div><FatherAndDaughter className="w-full max-w-[24rem]" /></div><div className="-mt-8"><Moments on={on} /></div></div></section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="display text-4xl sm:text-5xl">Who we send to the door</h2>
        <div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {([
            [BadgeCheck, "Checked before the first visit", "A photo ID check and a police check are both complete before a companion can be assigned. The app blocks it otherwise."],
            [Stethoscope, "Trained in nursing and physiotherapy", "We hire nursing and physiotherapy graduates from colleges in Mangalore, Manipal, Goa and Hyderabad."],
            [RefreshCw, "A backup within 4 hours", "If a home attendant cannot come, we send a replacement within four hours."],
            [FileCheck2, "Clear about what we are not", "Companions help, note and accompany. They do not diagnose, prescribe or decide on treatment."],
          ] as const).filter(([, t]) => on.HOME_ATTENDANT || !t.startsWith("A backup")).map(([Icon, t, x]) => (
            <div key={t} className="flex gap-4"><span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-teal text-white"><Icon size={26} /></span><div><h3 className="text-lg font-semibold">{t}</h3><p className="mt-1 max-w-prose text-ink-2">{x}</p></div></div>
          ))}
        </div>
      </section>

      <section id="partners" className="mx-auto max-w-6xl scroll-mt-28 px-4 pb-16">
        <h2 className="display mb-6 text-4xl sm:text-5xl">For employers and hospitals</h2>
        <PartnerInquiry />
      </section>
    </>
  );
}
