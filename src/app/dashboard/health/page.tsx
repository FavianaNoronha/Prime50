import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Doctors } from "@/components/Doctors";
import { hospitalsNear } from "@/lib/hospitals";
import { JsonForm } from "@/components/JsonForm";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { VitalsChart } from "@/components/VitalsChart";
import { WellnessSwitch } from "@/components/Wellness";
import { Empty, PageHead } from "@/components/bits";
import { REGIONS, SLOTS, SLOT_LABEL, regionOf } from "@/lib/catalog";
import { docName } from "@/lib/doc-rules";
import { db } from "@/lib/db";
import { firstName, fmtDate } from "@/lib/format";
import { REFILL_AT, toMedView } from "@/lib/meds";
import { withParent } from "@/lib/member";
import { voiceTrend } from "@/lib/wellness";
import { switchesFor } from "@/lib/switches";
import { isMember } from "@/lib/view";
import { ActionButton } from "@/components/ActionButton";
import { MedList } from "@/components/MedList";

export const metadata: Metadata = { title: "Health" };

export default async function Page() {
  const { user, parents, parent } = await withParent();
  const [medRows, vitals, docs, visits, voice, doctors, listed] = await Promise.all([
    db.medication.findMany({ where: { parentId: parent.id, isActive: true }, orderBy: [{ name: "asc" }, { scheduleSlot: "asc" }] }),
    db.vitalLog.findMany({ where: { parentId: parent.id }, orderBy: { recordedAt: "desc" }, take: 24 }),
    db.emergencyVaultDoc.findMany({ where: { parentId: parent.id, inEmergency: true }, orderBy: { updatedAt: "desc" } }),
    db.booking.findMany({ where: { parentId: parent.id, report: { publishedToFamilyAt: { not: null } } }, include: { report: true }, orderBy: { scheduledAt: "desc" } }),
    db.voiceWellnessLog.findMany({ where: { parentId: parent.id, recordedAt: { gt: new Date(Date.now() - 104 * 86400_000) } }, orderBy: { recordedAt: "asc" } }),
    db.memberDoctor.findMany({ where: { parentId: parent.id }, orderBy: { createdAt: "asc" } }),
    hospitalsNear(parent.city),
  ]);
  const trend = voiceTrend(voice), on = await switchesFor(parent.city), member = isMember(user, parent), name = firstName(parent.fullName);
  vitals.reverse();
  const bp = vitals.filter((v) => v.systolic && v.diastolic), sugar = vitals.filter((v) => v.bloodSugar);
  const meds = medRows.map(toMedView);
  const byName = [...new Set(meds.map((m) => `${m.name}|${m.dosage}`))].map((k) => meds.filter((m) => `${m.name}|${m.dosage}` === k));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-28">
      <PageHead title="Health" sub={`${parent.fullName}. Blood group ${parent.bloodGroup ?? "not recorded"}. Allergies: ${parent.allergies ?? "not recorded"}.`}><div className="flex flex-wrap gap-2"><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /><Link href="/dashboard/doctor" className="btn btn-primary">Summary for the doctor</Link></div></PageHead>
      <div className="space-y-6">
        <section className="card p-5" aria-label="Medicines today">
          <div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="display text-3xl">Medicines today</h2><p className="font-mono text-sm">{meds.filter((m) => m.taken).length} of {meds.length} taken</p></div>
          <MedList meds={meds} />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm"><span>{parent.medAlertsAt ? (member ? "If something is not ticked, we remind you, then tell your family an hour later." : `If something is not ticked, we remind ${name}, then tell you an hour later.`) : member ? "Would you like a reminder when a medicine is not ticked?" : `Would you like to know when ${name} has not ticked off a medicine?`}</span><ActionButton key={String(!!parent.medAlertsAt)} url={`/api/parents/${parent.id}/med-alerts`} data={{ on: !parent.medAlertsAt }} className={parent.medAlertsAt ? "link cursor-pointer" : "btn btn-quiet"}>{parent.medAlertsAt ? "Turn alerts off" : "Turn alerts on"}</ActionButton></div>
        </section>

        <section className="card p-5">
          <h2 className="display mb-4 text-3xl">Readings</h2>
          {vitals.length ? (
            <div className="grid gap-8 lg:grid-cols-2">
              <VitalsChart title="Blood pressure" unit="mmHg" dates={bp.map((v) => v.recordedAt.toISOString())} series={[{ name: "Upper", color: "#0F6A5E", values: bp.map((v) => v.systolic!) }, { name: "Lower", color: "#0F6A5E", dash: "5 4", values: bp.map((v) => v.diastolic!) }]} />
              <VitalsChart title="Blood sugar" unit="mg/dL" dates={sugar.map((v) => v.recordedAt.toISOString())} series={[{ name: "Sugar", color: "#B85D3B", values: sugar.map((v) => v.bloodSugar!) }]} />
            </div>
          ) : <Empty>No readings yet. Add one below, or they will arrive with the next visit report.</Empty>}
          <details className="mt-5"><summary className="link cursor-pointer">Add a reading</summary>
            <JsonForm url="/api/vitals" extra={{ parentId: parent.id }} numbers={["systolic", "diastolic", "bloodSugar", "pulse"]} submit="Save reading" done="Saved" className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[["systolic", "BP upper"], ["diastolic", "BP lower"], ["bloodSugar", "Sugar"], ["pulse", "Pulse"]].map(([n, l]) => <div key={n}><label className="label" htmlFor={n}>{l}</label><input id={n} name={n} type="number" className="field font-mono" /></div>)}</div>
            </JsonForm>
          </details>
        </section>

        <section className="card p-5">
          <h2 className="display mb-3 text-3xl">Medicine list and refills</h2>
          {byName.length ? (
            <ul className="divide-y divide-line">
              {byName.map((g) => (
                <li key={g[0].id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div><p><strong>{g[0].name}</strong> <span className="font-mono text-sm">{g[0].dosage}</span></p><p className="text-sm text-muted">{g.map((m) => SLOT_LABEL[m.slot]).join(" and ")}{g[0].instructions && `. ${g[0].instructions}`}</p></div>
                  <div className="flex flex-wrap gap-2">{g[0].changed && <span className="tag tag-clay">{g[0].changeNote ?? "Changed recently"}</span>}<span className={`tag ${g[0].daysLeft <= REFILL_AT ? "tag-red" : ""}`}>{g[0].daysLeft <= REFILL_AT ? `Refill: ${g[0].daysLeft} days left` : `${g[0].daysLeft} days left`}</span></div>
                </li>
              ))}
            </ul>
          ) : <Empty>No medicines yet.</Empty>}
          <details className="mt-4"><summary className="link cursor-pointer">Add a medicine</summary>
            <JsonForm url="/api/medications" extra={{ parentId: parent.id }} numbers={["daysSupplyLeft"]} lists={["slots"]} submit="Add medicine" done="Added" className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="m-name">Name on the strip</label><input id="m-name" name="name" className="field" required /></div><div><label className="label" htmlFor="m-dose">Dose</label><input id="m-dose" name="dosage" className="field" placeholder="40 mg" required /></div><div><label className="label" htmlFor="m-how">How to take it</label><input id="m-how" name="instructions" className="field" placeholder="After breakfast" /></div><div><label className="label" htmlFor="m-days">Days of supply left</label><input id="m-days" name="daysSupplyLeft" type="number" min={0} max={365} defaultValue={30} className="field" required /></div></div>
              <fieldset className="flex flex-wrap gap-x-5"><legend className="label">When</legend>{SLOTS.map((s) => <label key={s} className="flex min-h-[var(--tap)] items-center gap-2"><input type="checkbox" name="slots" value={s} className="size-5 accent-teal" /> {SLOT_LABEL[s]}</label>)}</fieldset>
            </JsonForm>
          </details>
        </section>

        <Doctors key={parent.id} parent={parent} doctors={doctors} name={firstName(parent.fullName)} hospitals={[...new Set([...listed.map((h) => h.name), ...REGIONS[regionOf(parent.city)].hospitals])]} />

        {on.voice_wellness && <section className="card p-5" aria-label="Voice Wellness">
          <h2 className="display text-3xl">Voice Wellness</h2>
          <p className="mb-4 max-w-prose text-muted">Compares {firstName(parent.fullName)}&rsquo;s speaking pace with their own past, from voice postcards and the voice helper. It is not a medical test and does not diagnose anything.</p>
          {parent.voiceWellnessOptIn && <>
            <p className={`rounded-lg p-4 ${trend.state === "SHIFT" ? "bg-clay-soft" : "bg-sage"}`}><strong>{trend.headline}.</strong> {trend.advice}</p>
            {voice.length > 1 && <div className="mt-5 grid gap-8 lg:grid-cols-2">
              <VitalsChart title="Average pause" unit="seconds" step={0.1} dates={voice.map((v) => v.recordedAt.toISOString())} series={[{ name: "Pause", color: "#0F6A5E", values: voice.map((v) => v.avgPauseSec) }]} />
              <VitalsChart title="Speaking pace" unit="words a minute" dates={voice.map((v) => v.recordedAt.toISOString())} series={[{ name: "Pace", color: "#B85D3B", values: voice.map((v) => Math.round(v.speechRateWpm)) }]} />
            </div>}
            <p className="mt-3 text-sm text-muted">Agreed by {parent.voiceWellnessBy}{parent.voiceWellnessAt && ` on ${fmtDate(parent.voiceWellnessAt)}`}.</p>
          </>}
          {!parent.voiceWellnessOptIn && <p>It is off, and nothing is measured. If {firstName(parent.fullName)} agrees, we keep the pace and the length of pauses from each clip, never a score of their health. Only the family can see it.</p>}
          <WellnessSwitch parentId={parent.id} on={parent.voiceWellnessOptIn} name={firstName(parent.fullName)} isMember={user.role === "PARENT" || parent.relation === "Self"} hasLogin={!!parent.userId} />
        </section>}

        <section className="card p-5">
          <h2 className="display mb-3 text-3xl">Visit reports</h2>
          {visits.length ? <ul className="divide-y divide-line">{visits.map((b) => <li key={b.id} className="py-4"><p className="font-semibold">{b.hospitalOrLocation}, {fmtDate(b.scheduledAt)}</p><p className="mt-1 max-w-prose text-ink-2">{b.report!.aiSummaryEn}</p><Link href={`/dashboard/visits/${b.id}`} className="link mt-2 inline-block">Report and prescription</Link></li>)}</ul> : <Empty>Reports arrive here after each visit.</Empty>}
        </section>

        <section className="card p-5">
          <h2 className="display mb-1 text-3xl">Emergency documents</h2>
          <p className="mb-3 text-sm text-muted">What a hospital desk asks for first. Everything else is in Documents.</p>
          {docs.length ? <ul className="divide-y divide-line">{docs.map((d) => <li key={d.id} className="flex gap-3 py-3"><FileText size={22} className="mt-0.5 shrink-0 text-teal" aria-hidden /><div><p className="font-semibold">{d.title}</p><p className="text-sm text-muted">{docName(d.docType)}{d.providerOrPolicyNo && `. ${d.providerOrPolicyNo}`}. Updated {fmtDate(d.updatedAt)}</p>{d.notes && <p className="mt-1 whitespace-pre-line text-sm">{d.notes}</p>}{d.fileUrl && <a href={d.fileUrl} target="_blank" rel="noreferrer" className="link text-sm">Open file</a>}</div></li>)}</ul> : <Empty>Nothing is marked for emergencies yet. Start with the insurance card.</Empty>}
          <Link href="/dashboard/documents" className="btn btn-quiet mt-4">All documents</Link>
        </section>
      </div>
    </div>
  );
}
