import type { Metadata } from "next";
import { ActionButton } from "@/components/ActionButton";
import { JsonForm } from "@/components/JsonForm";
import { LiveRefresh } from "@/components/LiveRefresh";
import { Empty, PageHead } from "@/components/bits";
import { SosDesk } from "@/components/SosDesk";
import { podOf } from "@/lib/zones";
import { sosHelp } from "@/lib/nearby";
import { staffPage } from "@/lib/staff";
import { CITIES, CITY_KEYS } from "@/lib/catalog";
import { CHAI_CUTOFF_HOUR, missedChai } from "@/lib/chai";
import { CHAI_LADDER } from "@/lib/chai-ladder";
import { db } from "@/lib/db";
import { fmtDateTime, fmtTime, firstName, istClock, istDate } from "@/lib/format";

export const metadata: Metadata = { title: "Alerts" };

export default async function Page() {
  await staffPage("CUSTOMERS");
  const [steps, sos, scams, closed, unsent, chai] = await Promise.all([
    db.chaiEscalation.findMany({ where: { dateKey: istDate() }, orderBy: { createdAt: "asc" } }),
    db.sosAlert.findMany({ where: { status: "OPEN" }, include: { parent: { include: { doctors: true } } }, orderBy: { createdAt: "asc" } }),
    db.scamCheckRequest.findMany({ where: { status: "OPEN" }, include: { parent: true }, orderBy: [{ createdAt: "asc" }] }),
    db.sosAlert.findMany({ where: { status: "RESOLVED" }, include: { parent: true }, orderBy: { resolvedAt: "desc" }, take: 5 }),
    db.notificationLog.count({ where: { status: "FAILED", createdAt: { gt: new Date(Date.now() - 86400_000) } } }),
    missedChai([...CITY_KEYS]),
  ]);
  const help = new Map(await Promise.all(sos.map(async (a) => [a.id, await sosHelp(a)] as const)));
  chai.sort((a, b) => Number(steps.some((s) => s.parentId === b.id && s.step === "WELFARE")) - Number(steps.some((s) => s.parentId === a.id && s.step === "WELFARE")));
  scams.sort((a, b) => Number(b.aiRiskLevel === "HIGH") - Number(a.aiRiskLevel === "HIGH"));
  return (
    <>
      <LiveRefresh seconds={5} />
      <PageHead title="Alerts" />
      {unsent > 0 && <p role="alert" className="mb-6 rounded-[14px] bg-clay-soft p-4"><strong>{unsent} WhatsApp {unsent === 1 ? "message" : "messages"} did not go through in the last day.</strong> People may not have heard from us. Please phone them about anything urgent.</p>}
      <h2 className="mb-3 font-semibold text-muted">Emergency SOS</h2>
      {sos.length ? <ul className="space-y-4">{sos.map((a) => (
        <li key={a.id} className="grid gap-4 rounded-[14px] border-2 border-sos bg-white p-5 md:grid-cols-2">
          <div><p className="text-xl font-bold text-sos">{a.parent.fullName}, {a.parent.age}</p><p>{fmtDateTime(a.createdAt)}, pressed by {a.triggeredBy}</p>{a.notes && <p>{a.notes}</p>}<p className={a.ackAt ? "font-semibold text-teal" : "font-semibold text-sos"}>{a.ackAt ? `${a.ackBy} is on it since ${fmtTime(a.ackAt)}` : "Nobody has answered yet"}</p><p className="mt-2">{a.parent.address}, {CITIES[a.parent.city].label}</p><p>Blood {a.parent.bloodGroup ?? "not recorded"}. Allergies: {a.parent.allergies ?? "not recorded"}. Hospital: {a.parent.preferredHospital ?? "not chosen"}. Consent {a.parent.emergencyConsentSigned ? "signed" : "not signed"}.</p><div className="mt-3 flex flex-wrap gap-2">{!a.ackAt && <ActionButton url={`/api/sos/${a.id}`} className="btn btn-primary">I am on it</ActionButton>}{a.parent.phone && <a className="btn btn-sos" href={`tel:${a.parent.phone.replace(/\s/g, "")}`}>Call member</a>}{a.parent.emergencyContactPhone && <a className="btn btn-quiet" href={`tel:${a.parent.emergencyContactPhone.replace(/\s/g, "")}`}>Call {a.parent.emergencyContactName ?? "contact"}</a>}</div></div>
          <JsonForm url={`/api/sos/${a.id}/resolve`} method="PATCH" submit="Close alert"><label className="label" htmlFor={`s-${a.id}`}>How did it end?</label><textarea id={`s-${a.id}`} name="note" className="field" rows={3} required minLength={3} /></JsonForm>
          <SosDesk note={podOf(a.parent.city)?.note} id={a.id} name={firstName(a.parent.fullName)} address={`${a.parent.address}, ${CITIES[a.parent.city].label}`} care={{ hospital: a.parent.preferredHospital, insurer: a.parent.insurer, tpa: a.parent.tpa, doctors: a.parent.doctors }} help={help.get(a.id) ?? null} />
        </li>
      ))}</ul> : <Empty>No open emergencies.</Empty>}
      <h2 className="mb-3 mt-8 font-semibold text-muted">Scam Shield call-backs</h2>
      {scams.length ? <ul className="space-y-4">{scams.map((c) => (
        <li key={c.id} className="card grid gap-4 p-5 md:grid-cols-2">
          <div><p className="flex flex-wrap items-center gap-2 font-semibold">{c.parent.fullName} <span className={`tag ${c.aiRiskLevel === "HIGH" ? "tag-red" : "tag-clay"}`}>{c.aiRiskLevel === "HIGH" ? "High risk" : "Medium risk"}</span></p><p className="text-sm text-muted">{fmtDateTime(c.createdAt)}. Call {c.parent.phone ?? "number not recorded"}</p><p className="mt-2 break-words">&ldquo;{c.submittedText}&rdquo;</p>{c.callerNumber && <p className="font-mono text-sm">From {c.callerNumber}</p>}<p className="mt-2 text-sm text-ink-2">{c.aiExplanation}</p></div>
          <JsonForm url={`/api/scam-shield/${c.id}/resolve`} method="PATCH" submit="Save and close"><label className="label" htmlFor={`c-${c.id}`}>What did you tell them?</label><textarea id={`c-${c.id}`} name="note" className="field" rows={3} required minLength={3} /></JsonForm>
        </li>
      ))}</ul> : <Empty>No one is waiting for a call-back.</Empty>}
      <h2 id="chai" className="mb-3 mt-8 scroll-mt-32 font-semibold text-muted">Morning chai: please call and say hello</h2>
      <p className="mb-3 text-sm text-muted">By itself: a reminder to the member at 11:05, our desk at 11:30, the family at 11:45.</p>
      {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && <p className="mb-3 flex flex-wrap items-center gap-3 text-sm">Demo, pretend it is: {["11:05", "11:30", "11:45"].map((t) => <ActionButton key={t} url={`/api/cron/chai-check?at=${t}`} method="POST" className="link cursor-pointer">{t} AM</ActionButton>)}</p>}
      {chai.length ? <ul className="space-y-4">{chai.map((p) => (
        <li key={p.id} className="card grid gap-4 p-5 md:grid-cols-2">
          <div><p className="flex flex-wrap items-center gap-2 font-semibold">{p.fullName}, {p.age}{steps.some((s) => s.parentId === p.id && s.step === "WELFARE") && <span className="tag tag-red">P1: family asks for a visit</span>}</p><p>{CITIES[p.city].label}. Usually checks in, but has not today.</p><p className="text-sm text-muted">{p.address}</p><ul className="mt-1 text-sm">{steps.filter((s) => s.parentId === p.id).map((s) => <li key={s.id}>{fmtTime(s.createdAt)}: {CHAI_LADDER.find((l) => l.step === s.step)?.what ?? "Family asked us to send someone"}</li>)}</ul>{p.phone && <a className="btn btn-quiet mt-3" href={`tel:${p.phone.replace(/\s/g, "")}`}>Call {firstName(p.fullName)}</a>}</div>
          <JsonForm url="/api/admin/chai-call" extra={{ parentId: p.id }} submit="Save and tell the family"><label className="label" htmlFor={`t-${p.id}`}>How are they?</label><textarea id={`t-${p.id}`} name="note" className="field" rows={2} required minLength={3} /></JsonForm>
        </li>
      ))}</ul> : <Empty>{istClock().getUTCHours() < CHAI_CUTOFF_HOUR ? "Anyone who usually checks in and has not by 11:00 AM will appear here." : "Everyone who usually checks in has done so."}</Empty>}
      {closed.length > 0 && <><h2 className="mb-3 mt-8 font-semibold text-muted">Recently closed SOS</h2><ul className="card divide-y divide-line px-4">{closed.map((a) => <li key={a.id} className="py-3"><strong>{a.parent.fullName}</strong>, {fmtDateTime(a.createdAt)}. {a.notes}</li>)}</ul></>}
    </>
  );
}
