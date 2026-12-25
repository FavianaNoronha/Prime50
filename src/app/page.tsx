import Link from "next/link";
import { BadgeCheck, CassetteTape, Coffee, FileCheck2, Printer, RefreshCw, Stethoscope } from "lucide-react";
import { BRAND, DEMO_MODE, LAYERS, SERVICES } from "@/lib/catalog";
import { money } from "@/lib/format";
import { cardQr } from "@/lib/qr";
import { MemberCard } from "@/components/MemberCard";
import { Estimator } from "@/components/landing/Estimator";
import { UiPreview } from "@/components/landing/UiPreview";
import { PartnerInquiry } from "@/components/landing/PartnerInquiry";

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
  const qr = await cardQr(SAMPLE);
  return (
    <>
      <section className="border-b border-line bg-sage">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 lg:grid-cols-[1.15fr_1fr] lg:py-20">
          <div>
            <h1 className="display text-5xl sm:text-7xl">If you&rsquo;re 50+, you&rsquo;re eligible.</h1>
            <p className="mt-5 max-w-[34rem] text-lg text-ink-2">You spent fifty years taking care of everyone else. {BRAND} is the club that takes the hospital queues, bank errands and suspicious calls off your day, and keeps your children in the loop wherever they live.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#eligible" className="btn btn-primary">Check eligibility and prices</a>
              <Link href="/register" className="btn btn-quiet">Set it up for a parent</Link>
            </div>
            <p className="mt-6 text-sm text-ink-2">Now in Goa, Mangalore, Udupi and Hyderabad. Kochi is next.</p>
          </div>
          <div className="mx-auto w-full max-w-md"><MemberCard p={SAMPLE} qr={qr} /></div>
        </div>
      </section>

      <section id="eligible" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="display text-4xl sm:text-5xl">Are they eligible? What does it cost?</h2>
        <p className="mb-6 mt-3 max-w-prose text-ink-2">Fifty is the only requirement. Try one visit first. Plans can be cancelled any month.</p>
        <Estimator />
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-2">
          <div>
            <h2 className="display text-4xl sm:text-5xl">You cannot take leave for every check-up. We can go.</h2>
            <p className="mt-4 max-w-prose text-ink-2">A trained companion who speaks the family&rsquo;s language collects your parent, waits in the queue, listens to the doctor and brings everyone home. You get the update as it happens and a clear English report the same day.</p>
            <p className="mt-4 max-w-prose text-ink-2">The companion checks every medicine and dose against the prescription before the report reaches you.</p>
          </div>
          <figure>
            <ol className="space-y-3 rounded-[18px] bg-mist p-5">
              {VISIT.map(([t, m]) => (
                <li key={t} className="flex gap-3"><time className="w-12 shrink-0 pt-2 font-mono text-sm text-muted">{t}</time><p className="rounded-xl rounded-tl-sm bg-white px-4 py-2 text-ink">{m}</p></li>
              ))}
            </ol>
            <figcaption className="mt-2 text-sm text-muted">Example of the updates a family receives.</figcaption>
          </figure>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16"><UiPreview /></section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="display text-4xl sm:text-5xl">What a companion can do</h2>
          <div className="mt-8 grid gap-10 lg:grid-cols-3">
            {([1, 2, 3] as const).map((l) => (
              <div key={l}>
                <h3 className="display text-3xl text-teal">{LAYERS[l].name}</h3>
                <p className="mb-4 text-sm text-muted">{LAYERS[l].line}</p>
                <ul>
                  {SERVICES.filter((s) => s.layer === l).map((s) => (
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

      <section className="mx-auto max-w-6xl px-4 pt-16">
        <h2 className="display text-4xl sm:text-5xl">For the days between visits</h2>
        <div className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-3">
          {([
            [Coffee, "Morning Chai & Radio", "The day's weather, medicines and visits, read aloud. One tap tells you the chai is on and all is well."],
            [CassetteTape, "Yaadein voice postcards", "A new question each week. They answer in their own language, and you keep the recording."],
            [Printer, "The Sunday Fridge Gazette", "The week on one large-print sheet, with a code that calls you when it is scanned."],
          ] as const).map(([Icon, t, x]) => <div key={t}><Icon className="text-clay" size={28} aria-hidden /><h3 className="mt-2 text-lg font-semibold">{t}</h3><p className="mt-1 max-w-prose text-ink-2">{x}</p></div>)}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="display text-4xl sm:text-5xl">Who we send to the door</h2>
        <div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {([
            [BadgeCheck, "Checked before the first visit", "Aadhaar KYC and police verification are both complete before a companion can be assigned. The app blocks it otherwise."],
            [Stethoscope, "Trained in nursing and physiotherapy", "We hire nursing and physiotherapy graduates from colleges in Mangalore, Manipal, Goa and Hyderabad."],
            [RefreshCw, "A backup within 4 hours", "If a home attendant cannot come, we send a replacement within four hours."],
            [FileCheck2, "Clear about what we are not", "Companions help, note and accompany. They do not diagnose, prescribe or decide on treatment. Nursing and physio come from licensed partners."],
          ] as const).map(([Icon, t, x]) => (
            <div key={t} className="flex gap-4"><Icon className="mt-1 shrink-0 text-teal" size={26} aria-hidden /><div><h3 className="text-lg font-semibold">{t}</h3><p className="mt-1 max-w-prose text-ink-2">{x}</p></div></div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <h2 className="display mb-6 text-4xl sm:text-5xl">For employers and hospitals</h2>
        <PartnerInquiry />
      </section>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto max-w-6xl space-y-2 px-4 py-8 text-sm text-muted">
          <p>{BRAND} is a concierge service, not a hospital or an ambulance. In a medical emergency call <a className="link" href="tel:112">112</a>. For cyber fraud call <a className="link" href="tel:1930">1930</a>.</p>
          {DEMO_MODE && <p>This is a demonstration. Families, companions and records are invented.</p>}
        </div>
      </footer>
    </>
  );
}
