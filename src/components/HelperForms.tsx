"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { istDate } from "@/lib/format";
import type { Lesson } from "@/lib/lessons";
import { ALL_DAY, DAYS, PAPERS, clock, type PaperKind } from "@/lib/work-rules";
import { ErrorNote } from "./bits";

function useDo() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  return { busy, error, done, run: async (fn: () => Promise<unknown>, ok = "") => { setBusy(true); setError(""); setDone(""); try { await fn(); setDone(ok); router.refresh(); } catch (e) { setError((e as Error).message); } setBusy(false); } };
}

export function PaperUpload({ kind, again }: { kind: PaperKind; again?: boolean }) {
  const { busy, error, run } = useDo();
  return (
    <div><label className={`btn ${again ? "btn-quiet" : "btn-primary"} cursor-pointer focus-within:outline-3`}>{busy ? "Sending" : again ? "Send a newer one" : "Choose a photo or file"}
      <input type="file" className="sr-only" aria-label={`Send: ${PAPERS[kind].name}`} accept={kind === "PHOTO" ? "image/*" : "image/*,application/pdf"} capture={kind === "PHOTO" ? "user" : undefined} disabled={busy} onChange={(e) => {
        const f = e.target.files?.[0]; if (!f) return;
        const form = new FormData(); form.set("data", JSON.stringify({ kind })); form.set("file", f);
        void run(() => call("/api/helper/paper", "POST", form)); e.target.value = "";
      }} /></label><ErrorNote>{error}</ErrorNote></div>
  );
}

export function LessonCard({ lesson, passed }: { lesson: Lesson; passed: boolean }) {
  const { busy, error, run } = useDo();
  return (
    <details className="card p-4"><summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-semibold"><span>{lesson.title}</span><span className={`tag ${passed ? "tag-teal" : "tag-clay"}`}>{passed ? "Passed" : "To do"}</span></summary>
      <ul className="mt-3 list-disc space-y-2 pl-5">{lesson.points.map((p) => <li key={p}>{p}</li>)}</ul>
      {!passed && <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void run(() => call("/api/helper/lesson", "POST", { lesson: lesson.id, answers: lesson.ask.map((_, i) => Number(f.get(`q${i}`))) })); }}>
        {lesson.ask.map((a, i) => <fieldset key={a.q}><legend className="mb-1 font-semibold">{a.q}</legend>{a.options.map((o, j) => <label key={o} className="flex min-h-11 cursor-pointer items-center gap-2"><input type="radio" name={`q${i}`} value={j} required className="size-5 accent-teal" />{o}</label>)}</fieldset>)}
        <ErrorNote>{error}</ErrorNote><button className="btn btn-primary" disabled={busy}>Check my answers</button></form>}
    </details>
  );
}

const TIMES = Array.from({ length: 49 }, (_, i) => i * 30);
export interface SlotSet { slots: { from: number; to: number }[]; full: string[]; mine: string[] | null; fixed: boolean }
/** Slots for each day of the week, all of them with one press, or any other hours. */
export function HoursForm({ days, from, to, set }: { days: string; from: number; to: number; set: SlotSet }) {
  const { busy, error, done, run } = useDo();
  const [picks, setPicks] = useState(set.mine ?? []);
  const on = days.split(","), key = (d: number, i: number) => `${d}-${i}`, time = (s: { from: number; to: number }) => `${clock(s.from)} to ${clock(s.to)}`;
  if (set.fixed) return <p>Your days are fixed, because you have a guaranteed monthly minimum: {DAYS.filter((_, d) => set.full.some((p) => p.startsWith(`${d}-`))).join(", ")}, {clock(set.slots[0].from)} to {clock(set.slots.at(-1)!.to)}. Please ask our desk to change them.</p>;
  const save = (p: string[]) => run(async () => { setPicks(p); await call("/api/helper/hours", "PUT", { picks: p }); }, "Saved");
  return (
    <div className="space-y-4">
      <p>Choose the slots you want. Slots next to each other count as one stretch.</p>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save(set.full)}>Full days, {clock(set.slots[0].from)} to {clock(set.slots.at(-1)!.to)}</button>
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void save(picks); }}>
        {[1, 2, 3, 4, 5, 6, 0].map((d) => <fieldset key={d} className="grid grid-cols-3 gap-2"><legend className="mb-1 font-semibold">{DAYS[d]}</legend>{set.slots.map((s, i) => <label key={i} className="flex min-h-12 cursor-pointer items-center gap-1.5 rounded-xl border border-line px-2 py-1 text-sm leading-tight has-checked:border-teal has-checked:bg-sage"><input type="checkbox" className="accent-teal" aria-label={`${DAYS[d]} ${time(s)}`} checked={picks.includes(key(d, i))} onChange={(e) => setPicks(e.target.checked ? [...picks, key(d, i)] : picks.filter((p) => p !== key(d, i)))} /><span>{clock(s.from)} <span className="block whitespace-nowrap text-muted">to {clock(s.to)}</span></span></label>)}</fieldset>)}
        <button className="btn btn-quiet" disabled={busy}>Save my slots</button>
      </form>
      <details open={!set.mine}><summary className="link cursor-pointer">Other hours</summary>
        <form className="mt-3 space-y-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void run(async () => { await call("/api/helper/hours", "PATCH", { workDays: f.getAll("day").map(Number), workFrom: Number(f.get("from")), workTo: Number(f.get("to")) }); setPicks([]); }, "Saved"); }}>
          <fieldset><legend className="label">Days</legend><div className="flex flex-wrap gap-2">{DAYS.map((d, i) => <label key={d} className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-line px-3 has-checked:border-teal has-checked:bg-sage"><input type="checkbox" name="day" value={i} defaultChecked={on.includes(String(i))} className="accent-teal" />{d}</label>)}</div></fieldset>
          <div className="grid grid-cols-2 gap-3"><div><label className="label" htmlFor="h-from">From</label><select id="h-from" name="from" className="field" defaultValue={from}>{TIMES.slice(0, 48).map((t) => <option key={t} value={t}>{clock(t)}</option>)}</select></div>
            <div><label className="label" htmlFor="h-to">Until</label><select id="h-to" name="to" className="field" defaultValue={to}>{TIMES.slice(1).map((t) => <option key={t} value={t}>{t === ALL_DAY ? "Midnight" : clock(t)}</option>)}</select></div></div>
          <button className="btn btn-quiet" disabled={busy}>Save my hours</button>
        </form></details>
      <ErrorNote>{error}</ErrorNote>{done && <p role="status" className="font-semibold text-teal">{done}</p>}
    </div>
  );
}
export function LeaveForm() {
  const { busy, error, done, run } = useDo(), today = istDate();
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void run(() => call("/api/helper/leave", "POST", { fromDay: f.get("fromDay"), toDay: f.get("toDay"), sick: f.get("why") === "sick" }), "Added. No new jobs on those days."); }}>
      <fieldset className="flex flex-wrap gap-x-5"><legend className="label">Why</legend>{[["plan", "Planned leave"], ["sick", "I am ill"]].map(([v, t]) => <label key={v} className="flex min-h-11 cursor-pointer items-center gap-2"><input type="radio" name="why" value={v} defaultChecked={v === "plan"} className="size-5 accent-teal" />{t}</label>)}</fieldset>
      <div className="grid sm:grid-cols-2 gap-3"><div><label className="label" htmlFor="l-from">First day off</label><input id="l-from" name="fromDay" type="date" min={today} className="field" required /></div><div><label className="label" htmlFor="l-to">Last day off</label><input id="l-to" name="toDay" type="date" min={today} className="field" required /></div></div>
      <ErrorNote>{error}</ErrorNote>{done && <p role="status" className="font-semibold text-teal">{done}</p>}<button className="btn btn-quiet" disabled={busy}>Add leave</button>
    </form>
  );
}

export function BankForm({ hint, demo }: { hint: string | null; demo: boolean }) {
  const { busy, error, done, run } = useDo();
  const [kind, setKind] = useState<"UPI" | "BANK">("UPI");
  const [open, setOpen] = useState(!hint);
  if (!open || done) return <div className="flex flex-wrap items-center justify-between gap-3"><p role="status">{done || <>We send your money to: <strong>{hint}</strong></>}</p><button type="button" className="btn btn-quiet" onClick={() => location.reload()} hidden={!done}>OK</button>{!done && <button type="button" className="btn btn-quiet" onClick={() => setOpen(true)}>Change</button>}</div>;
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void run(() => call("/api/helper/bank", "PUT", { kind, ...Object.fromEntries(new FormData(e.currentTarget)) }), "Saved. Only the last four characters are shown from now on."); }}>
      {demo && <p className="rounded-lg bg-clay-soft p-3 text-sm">This is a test version. Please type made-up details only.</p>}
      <div><label className="label" htmlFor="b-kind">Pay me by</label><select id="b-kind" className="field" value={kind} onChange={(e) => setKind(e.target.value as "UPI")}><option value="UPI">UPI</option><option value="BANK">Bank account</option></select></div>
      <div><label className="label" htmlFor="b-holder">Name on the account</label><input id="b-holder" name="holder" className="field" required minLength={2} maxLength={80} autoComplete="off" /></div>
      {kind === "UPI" ? <div><label className="label" htmlFor="b-upi">UPI ID</label><input id="b-upi" name="upi" className="field" placeholder="name@bank" required autoComplete="off" /></div>
        : <><div><label className="label" htmlFor="b-acc">Account number</label><input id="b-acc" name="account" inputMode="numeric" className="field" required autoComplete="off" /></div><div><label className="label" htmlFor="b-ifsc">IFSC</label><input id="b-ifsc" name="ifsc" className="field uppercase" required maxLength={11} autoComplete="off" /></div></>}
      <p className="text-sm text-muted">Never type a PIN or a password here. Nobody from our side will ask for one.</p>
      <ErrorNote>{error}</ErrorNote><button className="btn btn-primary" disabled={busy}>Save</button>
    </form>
  );
}
