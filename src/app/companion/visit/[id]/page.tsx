import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Phone } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { AddExpense } from "@/components/AddExpense";
import { SpendingList } from "@/components/Spending";
import { AskOvertime, Escalate, RefusedAtDoor, ShareLocation } from "@/components/CompanionTools";
import { DebriefForm } from "@/components/DebriefForm";
import { JsonForm } from "@/components/JsonForm";
import { MedProposals } from "@/components/MedProposals";
import { ReportView } from "@/components/ReportView";
import { ArrivalTime, Checklist, VisitActions } from "@/components/VisitActions";
import { CallLink, CancelVisit } from "@/components/VisitChange";
import { PageHead, StatusTag } from "@/components/bits";
import { canReview } from "@/lib/booking-state";
import { service } from "@/lib/catalog";
import { companionContext } from "@/lib/companion";
import { db } from "@/lib/db";
import { docName } from "@/lib/doc-rules";
import { emergencyVault } from "@/lib/escalation-engine";
import { firstName, fmtDate, fmtDateTime, fmtTime, parseJson } from "@/lib/format";
import { RIDE_RULE, needsRide, rideTask } from "@/lib/rides";
import { PinsMap } from "@/components/PinsMap";
import { RED } from "@/components/map-colors";
import { mapLink, pointOf } from "@/lib/zones";

export const metadata: Metadata = { title: "Visit" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user, profile } = await companionContext();
  const b = await db.booking.findFirst({ where: { id: (await params).id, companionId: profile.id, status: { not: "CANCELLED" } }, include: { parent: { include: { payer: true } }, report: true, expenses: { orderBy: { createdAt: "desc" } }, reviews: { where: { reviewerRole: "COMPANION" } } } });
  if (!b) notFound();
  const p = b.parent;
  const home = pointOf(p);
  const vault = b.escalatedAt && ["IN_PROGRESS", "COMPLETED"].includes(b.status) ? await emergencyVault(user, b.id) : null;
  const proposals = ["IN_PROGRESS", "COMPLETED"].includes(b.status) ? await db.medProposal.findMany({ where: { parentId: b.parentId, status: "PENDING" }, orderBy: { createdAt: "asc" } }) : [];
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <div><Link href="/companion" className="link">All visits</Link></div>
      <PageHead title={p.fullName} sub={`${service(b.serviceType).name}. ${fmtDateTime(b.scheduledAt)}, ${b.hospitalOrLocation}`}><StatusTag status={b.status} /></PageHead>

      {vault && <section className="space-y-3 rounded-[14px] border-2 border-sos bg-white p-5" aria-label="Emergency papers">
        <h2 className="display text-3xl text-sos">Emergency papers</h2>
        <p>The family, our emergency desk{vault.hospital ? ` and ${vault.hospital}` : ""} have been told.</p>
        <dl className="grid gap-2 sm:grid-cols-2">{[["Blood group", vault.bloodGroup], ["Allergies", vault.allergies], ["Conditions", vault.conditions], ["Hospital", vault.hospital]].map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="text-lg font-semibold">{v ?? "Not recorded"}</dd></div>)}</dl>
        {vault.consent ? <><p className="text-sm">Consent signed by {vault.consent.by}{vault.consent.at && ` on ${fmtDate(vault.consent.at)}`}. You may help with admission forms. Treatment decisions stay with the member and family.</p>
          {vault.docs.length ? <ul className="divide-y divide-line">{vault.docs.map((d) => <li key={d.id} className="py-2"><p className="font-semibold">{docName(d.docType)}: {d.title}</p>{d.providerOrPolicyNo && <p className="font-mono text-sm">{d.providerOrPolicyNo}</p>}{d.notes && <p className="whitespace-pre-line text-sm">{d.notes}</p>}{d.fileUrl && <a className="link" href={d.fileUrl} target="_blank" rel="noreferrer">Open file</a>}</li>)}</ul> : <p className="text-sm">The family has not added insurance or hospital papers.</p>}</>
          : <p className="rounded-lg bg-clay-soft p-3">The family has not signed the emergency consent, so their papers stay closed. Please call {vault.contactName ?? "the family"} for them.</p>}
        <div className="flex flex-wrap gap-2"><CallLink phone="112" className="btn btn-sos">Call 112</CallLink><CallLink phone={vault.contactPhone}>Call {vault.contactName ?? "the family"}</CallLink></div>
      </section>}
      {b.refusedAt ? <section className="space-y-3 rounded-[14px] bg-clay-soft p-4"><p className="font-semibold">The family knows you are at the door. Please wait a few minutes while they talk to {firstName(p.fullName)}.</p><div className="flex flex-wrap gap-2"><CallLink phone={p.payer.phone} className="btn btn-primary">Call {firstName(p.payer.name)}</CallLink><ActionButton url={`/api/bookings/${b.id}/refused`} method="DELETE">They will go after all</ActionButton><CancelVisit id={b.id} reason="PARENT_REFUSED_AT_DOOR" label="End this visit" title="End this visit?" confirm="End this visit" /></div></section>
        : <VisitActions id={b.id} status={b.status} arrived={!!b.arrivedAt} />}
      {!b.arrivedAt && !b.refusedAt && (b.status === "EN_ROUTE" || (b.status === "ASSIGNED" && b.backupDueAt)) && <ArrivalTime id={b.id} eta={b.etaAt && fmtTime(b.etaAt)} />}
      <ShareLocation id={b.id} status={b.status} memberAgreed={!!p.liveLocationAt} member={firstName(p.fullName)} />
      {b.status === "IN_PROGRESS" && <div className="grid gap-3 sm:grid-cols-2"><AskOvertime id={b.id} state={b.overtimeStatus} />{!b.escalatedAt && <Escalate id={b.id} member={firstName(p.fullName)} />}</div>}
      {b.status === "EN_ROUTE" && !b.refusedAt && <RefusedAtDoor id={b.id} member={firstName(p.fullName)} />}
      {b.checkInAt && <p className="flex items-center gap-2 text-sm"><MapPin size={17} className="text-teal" aria-hidden /> Checked in at {fmtTime(b.checkInAt)}{b.checkInLat != null ? `, location ${b.checkInLat.toFixed(4)}, ${b.checkInLng!.toFixed(4)}` : ", no location recorded"}</p>}

      <section className="rounded-[14px] bg-sos-soft p-4"><h2 className="font-semibold text-sos">Medical alerts</h2><p><strong>Allergies:</strong> {p.allergies ?? "not recorded"}</p><p><strong>Conditions:</strong> {p.chronicConditions ?? "not recorded"}</p><p><strong>Blood group:</strong> {p.bloodGroup ?? "not recorded"}</p><p><strong>Emergency consent:</strong> {p.emergencyConsentSigned ? "signed" : "not signed"}</p></section>

      {(b.doctorName || (b.serviceType === "OPD_ESCORT" && (p.insurer || p.tpa)) || needsRide(b.serviceType)) && b.status !== "REPORT_SENT" && <section className="card space-y-3 p-5"><h2 className="font-semibold text-muted">Doctor and ride</h2>
        {b.serviceType === "OPD_ESCORT" && <p><span className="text-muted">Take {firstName(p.fullName)} to:</span> <strong>{[b.doctorName, b.hospitalOrLocation].filter(Boolean).join(", ")}</strong></p>}
        {b.serviceType === "OPD_ESCORT" && (p.insurer || p.tpa) && <p><span className="text-muted">Insurance:</span> {[p.insurer, p.tpa && `TPA ${p.tpa}`].filter(Boolean).join(", ")}. Bring the card.</p>}
        {needsRide(b.serviceType) && <><p>{rideTask(b, firstName(p.fullName)) ?? "Ask the family how they would like to travel."}</p><p className="rounded-lg bg-clay-soft p-3 font-semibold">{RIDE_RULE}</p></>}
      </section>}

      <section className="card space-y-3 p-5"><p><span className="text-muted">Address:</span> {p.address}</p>{home && <PinsMap label={`Map of ${firstName(p.fullName)}'s home`} pins={[{ ...home, label: `${firstName(p.fullName)}'s home`, color: RED }]} />}<p><span className="text-muted">Speaks:</span> {p.languages}</p>{b.specialNotes && <p><span className="text-muted">Notes:</span> {b.specialNotes}</p>}
        <div className="flex flex-wrap gap-2">{p.phone && <a className="btn btn-quiet" href={`tel:${p.phone.replace(/\s/g, "")}`}><Phone size={18} aria-hidden /> Call {firstName(p.fullName)}</a>}<a className="btn btn-quiet" target="_blank" rel="noreferrer" href={home ? mapLink(home) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address)}`}><MapPin size={18} aria-hidden /> Directions</a></div>
      </section>

      <section className="card p-5"><h2 className="mb-1 font-semibold text-muted">Checklist</h2><Checklist id={b.id} items={parseJson(b.checklistJson, [])} locked={b.status === "REPORT_SENT"} /></section>

      {(b.expenses.length > 0 || ["IN_PROGRESS", "COMPLETED"].includes(b.status)) && <section className="card p-5"><h2 className="mb-1 font-semibold text-muted">Money you spent</h2>{b.expenses.length > 0 && <SpendingList items={b.expenses} mine can={b.status === "REPORT_SENT" ? undefined : "remove"} />}{["IN_PROGRESS", "COMPLETED"].includes(b.status) && <div className="mt-3"><AddExpense bookingId={b.id} /></div>}</section>}
      {proposals.length > 0 && <MedProposals items={proposals} />}
      {["ASSIGNED", "EN_ROUTE"].includes(b.status) && !b.refusedAt && <p className="text-sm">Something has come up? <CancelVisit id={b.id} reason="COMPANION_NO_SHOW" label="I cannot do this visit" title="Hand this visit over?" confirm="Hand it over" className="link cursor-pointer" /></p>}

      {b.status === "COMPLETED" && <DebriefForm bookingId={b.id} name={firstName(p.fullName)} />}
      {b.status === "REPORT_SENT" && b.report && <section className="card p-5"><h2 className="display mb-3 text-3xl">Report sent to the family</h2><ReportView r={b.report} /></section>}
      {canReview(b.status) && <section className="card p-5"><h2 className="font-semibold">Home-safety note</h2><p className="mb-3 text-sm text-muted">Loose rugs, a dark staircase, a gas smell, or anything that worried you. Only our ops team sees this.</p>
        {b.reviews[0]?.companionSafetyNote && <p className="mb-3 rounded-lg bg-sage p-3">Sent: {b.reviews[0].companionSafetyNote}</p>}
        <JsonForm url="/api/reviews" extra={{ bookingId: b.id }} submit="Send to ops" done="Sent to our ops team"><label className="label" htmlFor="safety">What did you notice?</label><textarea id="safety" name="companionSafetyNote" className="field" rows={3} required minLength={5} /></JsonForm>
      </section>}
    </div>
  );
}
