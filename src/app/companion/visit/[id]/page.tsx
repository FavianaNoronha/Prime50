import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Phone } from "lucide-react";
import { DebriefForm } from "@/components/DebriefForm";
import { ReportView } from "@/components/ReportView";
import { Checklist, VisitActions } from "@/components/VisitActions";
import { PageHead, StatusTag } from "@/components/bits";
import { service } from "@/lib/catalog";
import { companionContext } from "@/lib/companion";
import { db } from "@/lib/db";
import { firstName, fmtDateTime, fmtTime, parseJson } from "@/lib/format";

export const metadata: Metadata = { title: "Visit" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { profile } = await companionContext();
  const b = await db.booking.findFirst({ where: { id: (await params).id, companionId: profile.id, status: { not: "CANCELLED" } }, include: { parent: true, report: true } });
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
    </div>
  );
}
