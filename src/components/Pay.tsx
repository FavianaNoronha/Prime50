import Link from "next/link";
import { Award } from "lucide-react";
import type { MonthSheet } from "@/lib/pay";
import { fmtDay, money } from "@/lib/format";
import { LEVEL_KEYS, LEVEL_NAME, asLevel, toNext, type LevelKey, type PayRules, type Track } from "@/lib/pay-rules";

const inr = (n: number) => money(n, "INR");
const noon = (day: string) => new Date(`${day}T12:00:00+05:30`);

export const LevelTag = ({ level }: { level: LevelKey }) => <span className={`tag inline-flex items-center gap-1 ${level === "STANDARD" ? "" : level === "SILVER" ? "tag-teal" : "tag-clay"}`}><Award size={15} aria-hidden /> {LEVEL_NAME[level]}</span>;

/** At the top of a helper's day: today, this month and the level. */
export function MonthStrip({ sheet, level, today, target }: { sheet: MonthSheet; level: LevelKey; today: number; target: number }) {
  return (
    <Link href="/companion/earnings" className="card mb-6 block p-4 hover:bg-sage" aria-label="This month">
      <span className="flex items-center justify-between gap-3"><strong>This month</strong><LevelTag level={level} /></span>
      <span className="mt-2 grid grid-cols-3 text-center">{[["Visits done", String(sheet.visits)], ["Earned", inr(sheet.pay)], ["Today", `${today} of ${target}`]].map(([k, v]) => <span key={k}><span className="block font-mono text-xl font-semibold">{v}</span><span className="text-sm text-muted">{k}</span></span>)}</span>
    </Link>
  );
}

/** The level, what it pays, and what brings the next one. */
export function LevelCard({ level, rules, track }: { level: LevelKey; rules: PayRules; track: Track }) {
  const step = toNext(rules, track, level), want = step && rules.levels[step.key];
  const bar = (have: number, need: number, label: string) => need > 0 && <div><p className="flex justify-between gap-3 text-sm"><span>{label}</span><span className="font-mono">{Math.min(have, need)} of {need}</span></p><progress className="h-2.5 w-full accent-teal" value={Math.min(have, need)} max={need} aria-label={label} /></div>;
  return (
    <section className="card space-y-3 p-5" aria-label="Your level">
      <h2 className="flex items-center justify-between gap-3 text-lg font-semibold"><span>Your level</span><LevelTag level={level} /></h2>
      <p><strong className="font-mono text-xl">{inr(rules.levels[level].pay)}</strong> for a two-hour visit, and {inr(rules.travelInr)} for travel.</p>
      {step && want ? <div className="space-y-3 rounded-lg bg-sage p-4"><p className="font-semibold">{step.need.length ? `For ${LEVEL_NAME[step.key]} you need ${step.need.join(", ")}.` : `You have reached ${LEVEL_NAME[step.key]}. It starts on the 1st.`}</p>
        {bar(track.visits, want.visits, "Visits in all")}{bar(step.have, want.families, `Families visited ${want.months} months in a row`)}<p className="text-sm">There you earn {inr(want.pay)} for a two-hour visit.</p></div> : <p>This is the highest level.</p>}
      <details><summary className="link cursor-pointer">How levels work</summary><div className="mt-3 space-y-2 text-sm">
        <div className="overflow-x-auto"><table className="data"><thead><tr><th>Level</th><th>Two hours</th><th>Visits in all</th><th>Rating</th><th>On time</th><th>Families kept</th></tr></thead><tbody>{LEVEL_KEYS.map((k) => { const l = rules.levels[k]; return <tr key={k}><td>{LEVEL_NAME[k]}</td><td className="font-mono">{inr(l.pay)}</td><td>{l.visits || "Any"}</td><td>{l.rating || "Any"}</td><td>{l.onTime ? `${l.onTime}%` : "Any"}</td><td>{l.families ? `${l.families} for ${l.months} months` : "Any"}</td></tr>; })}</tbody></table></div>
        <p>We check levels on the 1st of each month. Leave, illness, a slow month and saying no to a visit never lower your level. Only quality or safety can, and we talk with you first.</p>
        <p>On time means you arrived no more than {rules.graceMin} minutes late, so please tap “I have arrived” at the door.</p>
        <p>Longer and shorter visits are paid by the same rate. The pay you see when you accept a visit never changes afterwards.</p></div></details>
    </section>
  );
}

/** One month, line by line. Used by the helper and by the desk. */
export function Statement({ sheet, title }: { sheet: MonthSheet; title: string }) {
  const facts: [string, string][] = [["Visits done", String(sheet.visits)], ["Days worked", String(sheet.days)], ["Hours", String(Math.round(sheet.minutes / 6) / 10)], ["Families", String(sheet.people)]];
  return (
    <section className="card p-5" aria-label={title}><h2 className="display text-3xl">{title}</h2>
      <p className="mt-1 text-lg"><strong>{sheet.visits === 1 ? "1 visit" : `${sheet.visits} visits`}</strong> completed.</p>
      <dl className="my-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{facts.map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="font-mono text-xl font-semibold">{v}</dd></div>)}</dl>
      <dl className="space-y-1 border-t border-line pt-3">{sheet.parts.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt>{k}</dt><dd className="font-mono">{inr(v)}</dd></div>)}<div className="flex justify-between gap-3 border-t border-line pt-2 text-lg font-semibold"><dt>Pay for the month</dt><dd className="font-mono">{inr(sheet.pay)}</dd></div>
        <div className="flex justify-between gap-3 text-sm text-muted"><dt>Not yet in a payout</dt><dd className="font-mono">{inr(sheet.unpaid)}</dd></div></dl>
      {sheet.waiting > 0 && <p className="mt-3 rounded-lg bg-clay-soft p-3">{sheet.waiting === 1 ? "1 visit still needs its report. Its pay is added then." : `${sheet.waiting} visits still need their report. Their pay is added then.`}</p>}
      {sheet.lines.length > 0 && <ul className="mt-4 divide-y divide-line border-t border-line">{sheet.lines.map((e) => <li key={e.id} className="flex justify-between gap-3 py-3"><span>{e.what}, {e.who}<span className="block text-sm text-muted">{fmtDay(noon(e.day))}{e.level && `, ${LEVEL_NAME[asLevel(e.level)]}`}{e.travel > 0 && `, ${inr(e.travel)} of it for travel`}{e.waiting ? ". Report needed" : e.paid ? ". In a payout" : ""}</span></span><span className={`font-mono ${e.waiting ? "text-muted" : ""}`}>{inr(e.amount)}</span></li>)}</ul>}
    </section>
  );
}

export const MonthPick = ({ month, months, base }: { month: string; months: [string, string][]; base: string }) => <nav aria-label="Month" className="no-print flex flex-wrap gap-2">{months.map(([m, n]) => <Link key={m} href={`${base}?month=${m}`} aria-current={m === month ? "page" : undefined} className={`btn ${m === month ? "btn-primary" : "btn-quiet"}`}>{n}</Link>)}</nav>;
