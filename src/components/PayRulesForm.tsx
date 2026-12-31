"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { service } from "@/lib/catalog";
import { call } from "@/lib/client";
import { money } from "@/lib/format";
import { LEVEL_KEYS, LEVEL_NAME, PAID_BY_TIME, cheapestPlanVisit, payFor, type Level, type LevelKey, type PayRules } from "@/lib/pay-rules";
import { DAYS, clock } from "@/lib/work-rules";
import { ErrorNote } from "./bits";

const TIMES = Array.from({ length: 97 }, (_, i) => i * 15), inr = (n: number) => money(n, "INR");
const ASK: [keyof Level, string, number][] = [["pay", "Pay for a two-hour visit, ₹", 1], ["visits", "Visits in all", 1], ["rating", "Rating", 0.1], ["onTime", "On time, %", 1], ["families", "Families kept", 1], ["months", "Kept for, months", 1]];
type NumKey = { [K in keyof PayRules]: PayRules[K] extends number ? K : never }[keyof PayRules];
const GROUPS: { title: string; note?: string; ask: [NumKey, string, number?][] }[] = [
  { title: "On top of a visit", ask: [["travelInr", "Travel for each visit, ₹"], ["halfHourInr", "Helper, for each extra half hour, ₹"], ["familyHalfHourInr", "Family pays for each extra half hour, ₹"], ["emergencyInr", "Extra for an emergency visit, ₹"], ["assessmentInr", "Fixed fee for a free assessment, ₹"], ["lateCancelInr", "When a family cancels late, ₹"], ["lateCancelHours", "Late means fewer hours before than"], ["loyaltyInr", "Loyalty bonus, ₹"], ["loyaltyMonths", "For each family kept for how many months"]] },
  { title: "Guaranteed minimum", note: "Only for helpers you give it to, one by one, under Companions. They get their visit pay or this sum, whichever is higher.", ask: [["guaranteeInr", "At least, for a month, ₹"], ["paidLeaveDays", "Paid days off in a month"], ["leaveDayInr", "Taken off for each further day, ₹"]] },
  { title: "Paying out", ask: [["questionsBy", "Questions until day"], ["payBy", "Paid by day"], ["advanceDay", "Advance from day"], ["advancePct", "Advance, up to % of earned"], ["gigPct", "Gig worker welfare fee, %. Our cost", 0.1]] },
];

export function PayRulesForm({ start, may }: { start: PayRules; may: boolean }) {
  const router = useRouter();
  const [r, setR] = useState(start), [busy, setBusy] = useState(false), [error, setError] = useState(""), [saved, setSaved] = useState(false);
  const set = (p: Partial<PayRules>) => { setR({ ...r, ...p }); setSaved(false); };
  const setLevel = (k: LevelKey, p: Partial<Level>) => set({ levels: { ...r.levels, [k]: { ...r.levels[k], ...p } } });
  const num = (id: string, label: string, value: number, on: (n: number) => void, step = 1) => <div key={id}><label className="label" htmlFor={id}>{label}</label><input id={id} type="number" min={0} step={step} className="field font-mono" value={Number.isNaN(value) ? "" : value} onChange={(e) => on(e.target.valueAsNumber)} required /></div>;
  const one = ([k, label, step]: [NumKey, string, number?]) => num(k, label, r[k], (n) => set({ [k]: n }), step);
  const time = (id: string, label: string, value: number, on: (n: number) => void) => <div><label className="label" htmlFor={id}>{label}</label><select id={id} className="field" value={value} onChange={(e) => on(Number(e.target.value))}>{TIMES.map((t) => <option key={t} value={t}>{clock(t)}</option>)}</select></div>;
  const slot = (i: number, p: object) => set({ slots: r.slots.map((s, j) => (j === i ? { ...s, ...p } : s)) }), last = r.slots.at(-1)!;
  const plan = cheapestPlanVisit();
  return (
    <form className="space-y-6" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(""); try { await call("/api/admin/pay-rules", "PUT", r); setSaved(true); router.refresh(); } catch (x) { setError((x as Error).message); } setBusy(false); }}>
      <fieldset disabled={!may || busy} className="space-y-6">
        <section className="card p-5"><h2 className="mb-1 text-lg font-semibold">Levels</h2><p className="mb-4 text-muted">Everyone starts at Standard. Helpers move up by themselves on the 1st. Only a person can move someone down.</p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{LEVEL_KEYS.map((k) => <fieldset key={k} className="space-y-3 rounded-[14px] border border-line p-4"><legend className="px-1 font-semibold">{LEVEL_NAME[k]}</legend>{ASK.map(([f, label, step]) => (k !== "STANDARD" || f === "pay") && num(`${k}-${f}`, label, r.levels[k][f], (n) => setLevel(k, { [f]: n }), step))}</fieldset>)}</div></section>

        <section className="card p-5"><h2 className="mb-1 text-lg font-semibold">What this means for one visit</h2><p className="mb-3 text-muted">What the helper gets with travel. In brackets, what is left for us when the visit comes from the cheapest plan, at {inr(plan)} a visit.</p>
          <div className="overflow-x-auto"><table className="data"><thead><tr><th>Visit</th><th>Length</th><th>List price</th>{LEVEL_KEYS.map((k) => <th key={k}>{LEVEL_NAME[k]}</th>)}</tr></thead><tbody>{PAID_BY_TIME.map((t) => <tr key={t}><td>{service(t).name}</td><td className="font-mono">{service(t).minutes / 60} h</td><td className="font-mono">{inr(service(t).inr)}</td>{LEVEL_KEYS.map((k) => { const pay = payFor(r, t, k) + (r.travelInr || 0), left = plan - pay; return <td key={k} className="whitespace-nowrap font-mono">{inr(pay)} <span className={left < 0 ? "font-semibold text-sos" : "text-muted"}>({left < 0 ? `- ${inr(-left)}` : inr(left)})</span></td>; })}</tr>)}</tbody></table></div>
          <p className="mt-3 text-sm text-muted">What is left still has to cover the desk, payment fees, insurance, messages and tax.</p></section>

        <section className="card space-y-4 p-5"><h2 className="text-lg font-semibold">The working day</h2><p className="text-muted">Helpers choose from these slots. A change counts for slots chosen from then on.</p>
          <fieldset><legend className="label">Days</legend><div className="flex flex-wrap gap-2">{DAYS.map((d, i) => <label key={d} className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-line px-3 has-checked:border-teal has-checked:bg-sage"><input type="checkbox" checked={r.workDays.includes(i)} onChange={(e) => set({ workDays: e.target.checked ? [...r.workDays, i].sort() : r.workDays.filter((x) => x !== i) })} className="accent-teal" />{d}</label>)}</div></fieldset>
          {r.slots.map((s, i) => <div key={i} className="grid grid-cols-2 gap-3">{time(`s${i}-from`, `Slot ${i + 1}, from`, s.from, (n) => slot(i, { from: n }))}{time(`s${i}-to`, `Slot ${i + 1}, until`, s.to, (n) => slot(i, { to: n }))}</div>)}
          <div className="flex flex-wrap gap-3">{r.slots.length < 6 && last.to <= 1320 && <button type="button" className="btn btn-quiet" onClick={() => set({ slots: [...r.slots, { from: last.to + 45, to: Math.min(1440, last.to + 165) }] })}>Add a slot</button>}{r.slots.length > 1 && <button type="button" className="btn btn-quiet" onClick={() => set({ slots: r.slots.slice(0, -1) })}>Remove the last slot</button>}</div>
          <div className="grid gap-3 sm:grid-cols-2">{one(["dayVisits", "Most visits in a day"])}{one(["gapMin", "Minutes kept free between visits"])}{one(["graceMin", "Minutes late that still count as on time"])}{one(["noticeDays", "Days of notice for planned leave"])}</div></section>

        {GROUPS.map((g) => <section key={g.title} className="card p-5"><h2 className="mb-1 text-lg font-semibold">{g.title}</h2>{g.note && <p className="mb-3 text-muted">{g.note}</p>}
          {g.title === "Paying out" && <fieldset className="mb-3"><legend className="label">When helpers are paid</legend>{([["MONTHLY", "Once a month, for the month that has ended"], ["WEEKLY", "Every week, for work up to Sunday"]] as const).map(([v, t]) => <label key={v} className="flex min-h-11 cursor-pointer items-center gap-2"><input type="radio" name="cycle" className="size-5 accent-teal" checked={r.cycle === v} onChange={() => set({ cycle: v })} />{t}</label>)}</fieldset>}
          <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">{g.ask.map(one)}</div></section>)}
      </fieldset>
      <ErrorNote>{error}</ErrorNote>{saved && <p role="status" className="font-semibold text-teal">Saved</p>}
      {may ? <button className="btn btn-primary" disabled={busy}>{busy ? "Saving" : "Save rates and levels"}</button> : <p className="text-muted">Only someone with access to everything can change these.</p>}
    </form>
  );
}
