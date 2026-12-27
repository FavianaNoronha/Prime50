import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { EasyBar } from "@/components/MemberShell";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { PrintNow } from "@/components/PrintButton";
import { PageHead } from "@/components/bits";
import { BRAND, CITIES, SLOTS, SLOT_LABEL } from "@/lib/catalog";
import { db } from "@/lib/db";
import { firstName, fmtDate } from "@/lib/format";
import { withParent } from "@/lib/member";

export const metadata: Metadata = { title: "Summary for the doctor" };

const cut = (t: string, n: number) => (t.length > n ? `${t.slice(0, n).replace(/\s+\S*$/, "")}…` : t);

/** One A4 page to hand to a doctor. It repeats what is recorded and draws no conclusions. */
export default async function Page() {
  const { user, parents, parent: p } = await withParent();
  const [meds, bp, sugar, reports] = await Promise.all([
    db.medication.findMany({ where: { parentId: p.id, isActive: true }, orderBy: { name: "asc" } }),
    db.vitalLog.findMany({ where: { parentId: p.id, systolic: { not: null }, diastolic: { not: null } }, orderBy: { recordedAt: "desc" }, take: 6 }),
    db.vitalLog.findMany({ where: { parentId: p.id, bloodSugar: { not: null } }, orderBy: { recordedAt: "desc" }, take: 6 }),
    db.visitReport.findMany({ where: { publishedToFamilyAt: { not: null }, booking: { parentId: p.id } }, include: { booking: true }, orderBy: { publishedToFamilyAt: "desc" }, take: 3 }),
  ]);
  const rows = [...new Set(meds.map((m) => `${m.name}|${m.dosage}`))].map((k) => { const g = meds.filter((m) => `${m.name}|${m.dosage}` === k); const say = SLOTS.flatMap((s) => g.filter((m) => m.scheduleSlot === s && m.instructions).map((m) => ({ s, text: m.instructions! })));
    // Different instructions for morning and evening are all kept, each with its own time.
    const how = new Set(say.map((x) => x.text)).size === 1 && say.length === g.length ? say[0].text : say.map((x) => (g.length > 1 ? `${SLOT_LABEL[x.s]}: ${x.text}` : x.text)).join(". ");
    return { ...g[0], slots: g.map((m) => m.scheduleSlot), notes: [how, ...new Set(g.map((m) => m.isRecentlyChanged && m.changeNote))].filter(Boolean).join(". ") }; });
  const fit = Math.max(0.6, Math.min(1, 1000 / (640 + 34 * rows.length + 78 * reports.length))).toFixed(3);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-28">
      <div className="no-print">
        <EasyBar user={user} parent={p} />
        <PageHead title="Summary for the doctor" sub="One page to print or send before an appointment."><div className="flex flex-wrap gap-2"><ParentSwitcher parents={parents.map((x) => ({ id: x.id, name: firstName(x.fullName) }))} current={p.id} /><PrintNow>Print or save as PDF</PrintNow></div></PageHead>
      </div>
      <article className="print-sheet doctor" style={{ "--gz": fit } as CSSProperties} aria-label="Summary for the doctor">
        <header><h2>{p.fullName}</h2><p>{p.age} years{p.dob && `, born ${fmtDate(p.dob)}`}. {CITIES[p.city].label}. Speaks {p.languages}.</p></header>
        <dl>{[["Allergies", p.allergies], ["Conditions", p.chronicConditions], ["Blood group", p.bloodGroup], ["Insurance", [p.insurer, p.tpa && `TPA ${p.tpa}`].filter(Boolean).join(", ")], ["Family contact", p.emergencyContactName && `${p.emergencyContactName}, ${p.emergencyContactPhone ?? "no number"}`]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || "Not recorded"}</dd></div>)}</dl>
        <section><h3>Medicines now</h3>{rows.length ? <table><thead><tr><th scope="col">Medicine</th><th scope="col">Dose</th><th scope="col">When</th><th scope="col">Notes</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><th scope="row">{r.name}</th><td>{r.dosage}</td><td>{SLOTS.filter((s) => r.slots.includes(s)).map((s) => SLOT_LABEL[s]).join(", ")}</td><td>{r.notes}</td></tr>)}</tbody></table> : <p>None on the list.</p>}</section>
        <div className="doc-two">
          <section><h3>Blood pressure (mmHg)</h3>{bp.length ? <ul>{bp.map((v) => <li key={v.id}><span>{fmtDate(v.recordedAt)}</span><b>{v.systolic}/{v.diastolic}</b></li>)}</ul> : <p>No readings.</p>}</section>
          <section><h3>Blood sugar (mg/dL)</h3>{sugar.length ? <ul>{sugar.map((v) => <li key={v.id}><span>{fmtDate(v.recordedAt)}</span><b>{v.bloodSugar}</b></li>)}</ul> : <p>No readings.</p>}</section>
        </div>
        <section><h3>Recent visits</h3>{reports.length ? reports.map((r) => <p key={r.id}><b>{fmtDate(r.booking.scheduledAt)}, {r.booking.hospitalOrLocation}.</b> {cut(r.aiSummaryEn, 300)}</p>) : <p>No reports yet.</p>}</section>
        <section><h3>What we want to ask today</h3><div className="doc-line" /><div className="doc-line" /><div className="doc-line" /></section>
        <footer>Made on {fmtDate(new Date())} from what the family and companions wrote in {BRAND}. Home readings, not a medical opinion. Please check against the prescriptions.</footer>
      </article>
    </div>
  );
}
