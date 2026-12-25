import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Phone } from "lucide-react";
import { DebriefForm } from "@/components/DebriefForm";
import { JsonForm } from "@/components/JsonForm";
import { ReportView } from "@/components/ReportView";
import { Checklist, VisitActions } from "@/components/VisitActions";
import { PageHead, StatusTag } from "@/components/bits";
import { canReview } from "@/lib/booking-state";
import { service } from "@/lib/catalog";
import { companionContext } from "@/lib/companion";
import { db } from "@/lib/db";
import { firstName, fmtDateTime, fmtTime, parseJson } from "@/lib/format";

export const metadata: Metadata = { title: "Visit" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { profile } = await companionContext();
  const b = await db.booking.findFirst({ where: { id: (await params).id, companionId: profile.id, status: { not: "CANCELLED" } }, include: { parent: true, report: true, reviews: { where: { reviewerRole: "COMPANION" } } } });
  if (!b) notFound();
  const p = b.parent;
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <div><Link href="/companion" className="link">All visits</Link></div>
      <PageHead title={p.fullName} sub={`${service(b.serviceType).name}. ${fmtDateTime(b.scheduledAt)}, ${b.hospitalOrLocation}`}><StatusTag status={b.status} /></PageHead>

      <VisitActions id={b.id} status={b.status} />
      {b.checkInAt && <p className="flex items-center gap-2 text-sm"><MapPin size={17} className="text-teal" aria-hidden /> Checked in at {fmtTime(b.checkInAt)}{b.checkInLat != null ? `, location ${b.checkInLat.toFixed(4)}, ${b.checkInLng!.toFixed(4)}` : ", no location recorded"}</p>}

      <section className="rounded-[14px] bg-sos-soft p-4"><h2 className="font-semibold text-sos">Medical alerts</h2><p><strong>Allergies:</strong> {p.allergies ?? "not recorded"}</p><p><strong>Conditions:</strong> {p.chronicConditions ?? "not recorded"}</p><p><strong>Blood group:</strong> {p.bloodGroup ?? "not recorded"}</p><p><strong>Emergency consent:</strong> {p.emergencyConsentSigned ? "signed" : "not signed"}</p></section>

      <section className="card space-y-3 p-5"><p><span className="text-muted">Address:</span> {p.address}</p><p><span className="text-muted">Speaks:</span> {p.languages}</p>{b.specialNotes && <p><span className="text-muted">Notes:</span> {b.specialNotes}</p>}
        <div className="flex flex-wrap gap-2">{p.phone && <a className="btn btn-quiet" href={`tel:${p.phone.replace(/\s/g, "")}`}><Phone size={18} aria-hidden /> Call {firstName(p.fullName)}</a>}<a className="btn btn-quiet" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address)}`}><MapPin size={18} aria-hidden /> Directions</a></div>
      </section>

      <section className="card p-5"><h2 className="mb-1 font-semibold text-muted">Checklist</h2><Checklist id={b.id} items={parseJson(b.checklistJson, [])} locked={b.status === "REPORT_SENT"} /></section>

      {b.status === "COMPLETED" && <DebriefForm bookingId={b.id} name={firstName(p.fullName)} />}
      {b.status === "REPORT_SENT" && b.report && <section className="card p-5"><h2 className="display mb-3 text-3xl">Report sent to the family</h2><ReportView r={b.report} /></section>}
      {canReview(b.status) && <section className="card p-5"><h2 className="font-semibold">Home-safety note</h2><p className="mb-3 text-sm text-muted">Loose rugs, a dark staircase, a gas smell, or anything that worried you. Only our ops team sees this.</p>
        {b.reviews[0]?.companionSafetyNote && <p className="mb-3 rounded-lg bg-sage p-3">Sent: {b.reviews[0].companionSafetyNote}</p>}
        <JsonForm url="/api/reviews" extra={{ bookingId: b.id }} submit="Send to ops" done="Sent to our ops team"><label className="label" htmlFor="safety">What did you notice?</label><textarea id="safety" name="companionSafetyNote" className="field" rows={3} required minLength={5} /></JsonForm>
      </section>}
    </div>
  );
}
