import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, ChevronRight, FileText, HeartPulse, Pill, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { ActionButton } from "@/components/ActionButton";
import { LiveRefresh } from "@/components/LiveRefresh";
import { MemberHome } from "@/components/MemberHome";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { Avatar, Empty, PageHead, StatusTag } from "@/components/bits";
import { CITIES, service } from "@/lib/catalog";
import { sharedWith } from "@/lib/circle";
import { todaysChai } from "@/lib/chai";
import { expiry } from "@/lib/doc-rules";
import { db } from "@/lib/db";
import { firstName, fmtDate, fmtDateTime, fmtTime, istDate, money } from "@/lib/format";
import { REFILL_AT, toMedView } from "@/lib/meds";
import { goWithoutParent, memberContext, memberHome, nextVisit } from "@/lib/member";
import { isMember } from "@/lib/view";

export const metadata: Metadata = { title: "Home" };

export default async function Page() {
  const { user, parents, parent } = await memberContext();
  if (!parent) return goWithoutParent(user);
  if (isMember(user, parent)) return <><LiveRefresh /><MemberHome {...await memberHome(user, parents, parent)} /></>;

  const [shared, unread, asked, papers, proposals, visit, medRows, sos, report, chai, wishes] = await Promise.all([
    sharedWith(user.id),
    db.careMessage.count({ where: { parentId: parent.id, fromTeam: true, readAt: null } }),
    db.chaiEscalation.findMany({ where: { parentId: parent.id, dateKey: istDate() } }),
    db.emergencyVaultDoc.findMany({ where: { parentId: parent.id, expiresOn: { not: null } } }),
    db.medProposal.count({ where: { parentId: parent.id, status: "PENDING" } }),
    nextVisit(parent.id),
    db.medication.findMany({ where: { parentId: parent.id, isActive: true }, orderBy: { name: "asc" } }),
    db.sosAlert.findFirst({ where: { parentId: parent.id, status: "OPEN" }, orderBy: { createdAt: "desc" } }),
    db.visitReport.findFirst({ where: { publishedToFamilyAt: { gt: new Date(Date.now() - 7 * 86400_000) }, booking: { parentId: parent.id } }, orderBy: { publishedToFamilyAt: "desc" }, include: { booking: true } }),
    todaysChai(parent.id),
    db.visitRequest.findMany({ where: { parentId: parent.id, answer: null, scheduledAt: { gt: new Date() } }, orderBy: { createdAt: "asc" } }),
  ]);
  const meds = medRows.map(toMedView), taken = meds.filter((m) => m.taken).length;
  const low = [...new Set(meds.filter((m) => m.daysLeft <= REFILL_AT).map((m) => m.name))];
  const name = firstName(parent.fullName);
  const renew = papers.filter((d) => ["soon", "expired"].includes(expiry(d.expiresOn).state));
  const step = (s: string) => asked.some((a) => a.step === s);

  // Only what waits for this person. When the list is empty, the whole section is gone.
  const needs: [string, ReactNode][] = [];
  if (!chai && step("OPS") && !step("WELFARE")) needs.push(["welfare", <><strong>{name} has not checked in, and our team is trying to call.</strong><ActionButton url={`/api/parents/${parent.id}/welfare-check`} method="POST" confirm={`Send someone to ${name}'s home now?`} className="btn btn-primary">Send someone to check</ActionButton></>]);
  if (visit?.overtimeStatus === "REQUESTED") needs.push(["overtime", <><strong>{visit.companion?.user.name} asks to stay half an hour more.</strong><Link className="btn btn-primary" href={`/dashboard/visits/${visit.id}`}>Answer now</Link></>]);
  for (const w of wishes) needs.push([w.id, <><span><strong>{name} would like: {service(w.serviceType).name}.</strong><br />{fmtDateTime(w.scheduledAt)}, {w.place}. This costs extra.</span><span className="flex flex-wrap gap-2"><Link className="btn btn-primary" href={`/dashboard/book?request=${w.id}`}>See and book</Link><ActionButton url={`/api/visit-requests/${w.id}`}>Not now</ActionButton></span></>]);
  if (visit && ["UNPAID", "PAY_LATER"].includes(visit.paymentStatus) && visit.priceAmount > 0) needs.push(["pay", <><strong>Pay {money(visit.priceAmount, visit.currency)} for the visit on {fmtDateTime(visit.scheduledAt)}.</strong><Link className="btn btn-primary" href={`/dashboard/visits/${visit.id}`}>Pay</Link></>]);
  if (unread) needs.push(["care", <><strong>Your care manager has written to you.</strong><Link className="btn btn-quiet" href="/dashboard/care">Read and reply</Link></>]);
  if (proposals) needs.push(["meds", <><strong>{proposals} {proposals === 1 ? "medicine" : "medicines"} to check from a paper you sent.</strong><Link className="btn btn-quiet" href="/dashboard/documents">Compare and approve</Link></>]);
  if (low.length) needs.push(["refill", <><strong>Refill soon: {low.join(", ")}.</strong><Link className="btn btn-quiet" href="/dashboard/book">Book a helper</Link></>]);
  if (renew.length) needs.push(["renew", <><strong>Needs renewing: {renew.map((d) => d.title).join(", ")}.</strong><Link className="btn btn-quiet" href="/dashboard/documents">Open papers</Link></>]);

  const row = "flex min-h-14 items-center gap-3 px-5 py-3 hover:bg-sage";
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-28">
      <LiveRefresh />
      <PageHead title={name} sub={CITIES[parent.city].label}><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /></PageHead>
      <div className="space-y-5">
        {sos && <div role="alert" className="rounded-[14px] bg-sos p-5 text-white"><p className="text-lg font-bold">SOS open since {fmtDateTime(sos.createdAt)}</p><p>Pressed by {sos.triggeredBy}. {sos.ackAt ? `${sos.ackBy} at our desk is dealing with it. ` : "Our desk has not answered yet. "}Call {name}{parent.phone ? ` on ${parent.phone}` : ""}, and call 112 if you cannot reach them.</p></div>}

        <section aria-label="Today" className="card divide-y divide-line overflow-hidden">
          <p className={row}><Sun size={24} className={`shrink-0 ${chai ? "text-teal" : "text-clay"}`} aria-hidden /><span>{chai?.checkedInAt ? <><strong>{name} is well.</strong> Checked in at {fmtTime(chai.checkedInAt)}.{chai.moodNote && ` “${chai.moodNote}”`}</> : chai ? <><strong>Our team called {name} this morning.</strong> {chai.opsNote}</> : <><strong>{name} has not checked in yet today.</strong> {step("WELFARE") ? "We are sending someone to check on them." : step("OPS") ? "Our team is trying to call them." : "If they usually do, our team calls at 11:30 AM."}</>}</span></p>
          <Link href="/dashboard/health" className={row}><Pill size={24} className="shrink-0 text-teal" aria-hidden /><span className="flex-1">{meds.length ? <><strong>{taken} of {meds.length}</strong> medicines taken today</> : "No medicines on the list yet"}</span><ChevronRight size={20} aria-hidden /></Link>
          {report && <Link href={`/dashboard/visits/${report.bookingId}`} className={row}><FileText size={24} className="shrink-0 text-teal" aria-hidden /><span className="flex-1"><strong>New report</strong> from {report.booking.hospitalOrLocation}, {fmtDate(report.publishedToFamilyAt!)}</span><ChevronRight size={20} aria-hidden /></Link>}
        </section>

        {needs.length > 0 && <section aria-label="Needs you"><h2 className="mb-2 text-lg font-semibold">Needs you</h2><ul className="space-y-3">{needs.map(([k, x]) => <li key={k} className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-clay-soft p-4">{x}</li>)}</ul></section>}

        <section className="next-visit card p-5">
          <h2 className="mb-3 text-lg font-semibold">Next visit</h2>
          {visit ? (
            <Link href={`/dashboard/visits/${visit.id}`} className="block rounded-lg">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="display text-4xl">{fmtDateTime(visit.scheduledAt)}</p><p className="mt-1">{service(visit.serviceType).name}, {visit.hospitalOrLocation}</p></div><StatusTag status={visit.status} /></div>
              {visit.companion && <div className="mt-4 flex items-center gap-3"><Avatar name={visit.companion.user.name} photo={visit.companion.photoUrl} /><p className="font-semibold">{visit.companion.user.name}</p></div>}
              {["EN_ROUTE", "IN_PROGRESS"].includes(visit.status) && <p className="link mt-3">See where they are</p>}
            </Link>
          ) : <Empty>Nothing is booked.</Empty>}
        </section>
        <Link href="/dashboard/book" className="btn btn-primary min-h-14 w-full !text-lg"><CalendarPlus size={24} aria-hidden /> Book a visit</Link>

        {shared.length > 0 && <p className="flex flex-wrap items-center gap-3 rounded-[14px] bg-sage p-4"><HeartPulse size={20} aria-hidden /><strong>Shared with you:</strong> {shared.map((s) => <Link key={s.id} className="link" href={`/dashboard/shared/${s.parent.id}`}>{s.parent.fullName}</Link>)}</p>}
      </div>
    </div>
  );
}
