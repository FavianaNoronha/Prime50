import type { Metadata } from "next";
import Link from "next/link";
import { CalendarHeart, Coffee, HeartPulse, Pill, Printer, ReceiptText } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { CardActions } from "@/components/PrintButton";
import { Consent } from "@/components/Consent";
import { Feed } from "@/components/Feed";
import { HomePinCard } from "@/components/HomePin";
import { LiveMap } from "@/components/LiveMap";
import { AREA_AT, pointOf } from "@/lib/zones";
import { LocationConsent } from "@/components/LocationConsent";
import { LiveRefresh } from "@/components/LiveRefresh";
import { MedList } from "@/components/MedList";
import { MemberCard } from "@/components/MemberCard";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { SeniorHome } from "@/components/SeniorHome";
import { Avatar, Empty, PageHead, StatusTag } from "@/components/bits";
import { activePlan } from "@/lib/bookings";
import { CITIES, plan, service } from "@/lib/catalog";
import { sharedWith } from "@/lib/circle";
import { todaysChai } from "@/lib/chai";
import { expiry } from "@/lib/doc-rules";
import { db } from "@/lib/db";
import { firstName, fmtDate, fmtDateTime, fmtTime, istDate, money } from "@/lib/format";
import { REFILL_AT, toMedView } from "@/lib/meds";
import { goWithoutParent, liveVisit, memberContext, nextVisit, seniorProps } from "@/lib/member";
import { cardQr } from "@/lib/qr";

export const metadata: Metadata = { title: "Home" };

export default async function Page() {
  const { user, parents, parent } = await memberContext();
  if (!parent) return goWithoutParent(user);
  const [shared, owed, unread] = await Promise.all([
    user.role === "PAYER" ? sharedWith(user.id) : [],
    db.visitExpense.aggregate({ where: { parentId: parent.id, paidBackAt: null }, _sum: { amountInr: true } }),
    db.careMessage.count({ where: { parentId: parent.id, fromTeam: true, readAt: null } }),
  ]);
  const [asked, papers, proposals, visit, medRows, vital, feed, sub, sos, qr, senior, report, chai, memory, onMap] = await Promise.all([
    db.chaiEscalation.findMany({ where: { parentId: parent.id, dateKey: istDate() } }),
    db.emergencyVaultDoc.findMany({ where: { parentId: parent.id, expiresOn: { not: null } } }),
    db.medProposal.count({ where: { parentId: parent.id, status: "PENDING" } }),
    nextVisit(parent.id),
    db.medication.findMany({ where: { parentId: parent.id, isActive: true }, orderBy: { name: "asc" } }),
    db.vitalLog.findFirst({ where: { parentId: parent.id, systolic: { not: null } }, orderBy: { recordedAt: "desc" } }),
    db.notificationLog.findMany({ where: { parentId: parent.id, userId: parent.payerId }, orderBy: { createdAt: "desc" }, take: 4 }),
    activePlan(parent.payerId),
    db.sosAlert.findFirst({ where: { parentId: parent.id, status: "OPEN" }, orderBy: { createdAt: "desc" } }),
    cardQr(parent),
    seniorProps(user, parent),
    db.visitReport.findFirst({ where: { publishedToFamilyAt: { not: null }, booking: { parentId: parent.id } }, orderBy: { publishedToFamilyAt: "desc" } }),
    todaysChai(parent.id),
    db.memoryPostcard.findFirst({ where: { parentId: parent.id }, orderBy: { createdAt: "desc" } }),
    liveVisit(parent.id),
  ]);
  const meds = medRows.map(toMedView);
  const low = [...new Map(meds.filter((m) => m.daysLeft <= REFILL_AT).map((m) => [m.name, m])).values()];
  const name = firstName(parent.fullName);
  const renew = papers.filter((d) => ["soon", "expired"].includes(expiry(d.expiresOn).state));
  const step = (s: string) => asked.some((a) => a.step === s);

  return (
    <>
      <LiveRefresh />
      <div className="only-senior"><SeniorHome {...senior} /></div>
      <div className="only-family mx-auto max-w-6xl px-4 py-8 pb-28">
        <PageHead title={parent.relation === "Self" ? `Hello, ${name}` : name} sub={`${CITIES[parent.city].label}. Speaks ${parent.languages}.`}>
          <div className="flex flex-wrap gap-2"><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /><Link href="/dashboard/book" className="btn btn-primary">Book a visit</Link></div>
        </PageHead>

        {sos && <div role="alert" className="mb-6 rounded-[14px] bg-sos p-5 text-white"><p className="text-lg font-bold">SOS open since {fmtDateTime(sos.createdAt)}</p><p>Pressed by {sos.triggeredBy}. {sos.ackAt ? `${sos.ackBy} at our desk is dealing with it. ` : "Our desk has not answered yet. "}Call {name}{parent.phone ? ` on ${parent.phone}` : ""}, and call 112 if you cannot reach them.</p></div>}

        <p className={`mb-6 flex flex-wrap items-center gap-3 rounded-[14px] p-4 sm:flex-nowrap ${chai ? "bg-sage" : "border border-dashed border-[#8a9a93]"}`}><Coffee size={24} className="shrink-0 text-clay" aria-hidden /><span>{chai?.checkedInAt ? <><strong>{name} had chai at {fmtTime(chai.checkedInAt)}. All good.</strong>{chai.moodNote && ` “${chai.moodNote}”`}</> : chai ? <><strong>Our team called {name} this morning.</strong> {chai.opsNote}</> : <>{name} has not checked in with morning chai yet. {step("WELFARE") ? "We are sending someone to check on them." : step("OPS") ? "Our team is trying to call them." : "If they usually do, we remind them at 11:05 AM and our team calls at 11:30."}</>}</span>{!chai && step("OPS") && !step("WELFARE") && user.role === "PAYER" && <span className="ml-auto"><ActionButton url={`/api/parents/${parent.id}/welfare-check`} method="POST" confirm={`Send someone to ${name}'s home now?`} className="btn btn-primary">Send someone to check</ActionButton></span>}</p>

        {visit?.overtimeStatus === "REQUESTED" && <p className="mb-6 rounded-[14px] bg-clay-soft p-4"><strong>{visit.companion?.user.name} asks to stay one more hour.</strong> <Link className="link" href={`/dashboard/visits/${visit.id}`}>Answer now</Link></p>}
        {unread > 0 && <p className="mb-6 rounded-[14px] bg-sage p-4"><strong>Your care manager has written to you.</strong> <Link className="link" href="/dashboard/care">Read and reply</Link></p>}
        {shared.length > 0 && <p className="mb-6 flex flex-wrap items-center gap-3 rounded-[14px] bg-sage p-4"><strong>Shared with you:</strong> {shared.map((s) => <Link key={s.id} className="link" href={`/dashboard/shared/${s.parent.id}`}>{s.parent.fullName}</Link>)}</p>}
        {proposals > 0 && <p className="mb-6 rounded-[14px] bg-clay-soft p-4"><strong>{proposals} {proposals === 1 ? "medicine" : "medicines"} to check</strong> from a paper you sent. <Link className="link" href="/dashboard/documents">Compare and approve</Link></p>}
        {renew.length > 0 && <p className="mb-6 rounded-[14px] bg-clay-soft p-4"><strong>Needs renewing:</strong> {renew.map((d) => d.title).join(", ")}. <Link className="link" href="/dashboard/documents">Open Documents</Link></p>}

        <ul className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {([
            ["/dashboard/health", Pill, "Medicines taken", `${meds.filter((m) => m.taken).length} of ${meds.length}`],
            ["/dashboard/health", HeartPulse, "Blood pressure", vital ? `${vital.systolic}/${vital.diastolic}` : "None yet"],
            ["/dashboard/plan", CalendarHeart, sub ? "Visits left on plan" : "Pay per visit", sub ? String(sub.creditsRemaining) : "No plan"],
            ["/dashboard/spending", ReceiptText, "To pay back", money(owed._sum.amountInr ?? 0, "INR")],
          ] as const).map(([href, Icon, label, value]) => <li key={label}><Link href={href} className="card flex h-full flex-col gap-3 p-4 hover:bg-sage"><span aria-hidden className="flex size-10 items-center justify-center rounded-xl bg-sage text-teal-deep"><Icon size={21} /></span><span><strong className="display block text-4xl">{value}</strong><span className="text-sm text-muted">{label}</span></span></Link></li>)}
        </ul>

        <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-6">
            <section className="next-visit card p-5">
              <h2 className="mb-3 font-semibold">Next visit</h2>
              {visit ? (
                <Link href={`/dashboard/visits/${visit.id}`} className="block rounded-lg">
                  <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="display text-4xl sm:text-5xl">{fmtDateTime(visit.scheduledAt)}</p><p className="mt-1">{service(visit.serviceType).name}, {visit.hospitalOrLocation}</p></div><StatusTag status={visit.status} /></div>
                  {visit.companion && <div className="mt-4 flex items-center gap-3"><Avatar name={visit.companion.user.name} /><div><p className="font-semibold">{visit.companion.user.name}</p><p className="text-sm text-muted">{visit.companion.qualification}. Speaks {visit.companion.languages}</p></div></div>}
                </Link>
              ) : <Empty>Nothing is booked. <Link href="/dashboard/book" className="link">Book a visit</Link>, or ask the helper to do it for you.</Empty>}
            </section>

            <LiveMap key={parent.id} visit={onMap} member={name} home={pointOf(parent)} area={AREA_AT[parent.city]} />

            <section className="card p-5">
              <div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="font-semibold text-muted">Medicines today</h2><p className="font-mono text-sm">{meds.filter((m) => m.taken).length} of {meds.length} taken</p></div>
              {low.length > 0 && <p className="mb-3 rounded-lg bg-clay-soft p-3 text-sm"><strong>Refill soon:</strong> {low.map((m) => `${m.name} (${m.daysLeft} ${m.daysLeft === 1 ? "day" : "days"} left)`).join(", ")}. <Link href="/dashboard/book" className="link">Book a pharmacy run</Link></p>}
              <MedList meds={meds} />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm"><span>{parent.medAlertsAt ? `If something is not ticked, we remind ${name}, then tell you an hour later.` : `Would you like to know when ${name} has not ticked off a medicine?`}</span><ActionButton key={String(!!parent.medAlertsAt)} url={`/api/parents/${parent.id}/med-alerts`} data={{ on: !parent.medAlertsAt }} className={parent.medAlertsAt ? "link cursor-pointer" : "btn btn-quiet"}>{parent.medAlertsAt ? "Turn alerts off" : "Turn alerts on"}</ActionButton></div>
            </section>

            {memory && <section className="postcard"><h2 className="font-semibold text-muted">Latest from Yaadein</h2><p className="display mt-1 text-3xl">{memory.promptText}</p><p className="mt-2 line-clamp-3 max-w-prose">{memory.transcriptEn ?? memory.transcriptOriginal}</p><Link href="/dashboard/yaadein" className="link mt-2 inline-block">Listen and reply</Link></section>}
            {report && <section className="card p-5"><h2 className="mb-2 font-semibold text-muted">Latest visit report, {fmtDate(report.publishedToFamilyAt!)}</h2><p className="max-w-prose">{report.aiSummaryEn}</p><Link href={`/dashboard/visits/${report.bookingId}`} className="link mt-3 inline-block">Open the full report</Link></section>}
          </div>

          <div className="space-y-6">
            <section className="card p-5"><h2 className="font-semibold text-muted">For the fridge</h2><p className="my-2">{name}&rsquo;s week in large print, with a code that calls the family.</p><Link href="/dashboard/gazette" className="btn btn-quiet"><Printer size={18} aria-hidden /> Print Sunday Fridge Gazette</Link></section>
            <section aria-label="Member card"><MemberCard p={parent} qr={qr} /><CardActions text={`${parent.fullName}, ${parent.memberCardNumber}. Blood group ${parent.bloodGroup ?? "not recorded"}. Allergies: ${parent.allergies ?? "not recorded"}. Emergency: ${parent.emergencyContactName ?? ""} ${parent.emergencyContactPhone ?? ""}`} /></section>
            <Consent parentId={parent.id} name={parent.fullName} signed={parent.emergencyConsentSigned} by={parent.emergencyConsentBy} at={parent.emergencyConsentAt ? fmtDate(parent.emergencyConsentAt) : null} />
            <HomePinCard key={`pin-${parent.id}`} parentId={parent.id} name={name} city={parent.city} at={pointOf(parent)} by={parent.pinnedBy} on={parent.pinnedAt ? fmtDate(parent.pinnedAt) : null} />
            <LocationConsent parentId={parent.id} name={name} by={parent.liveLocationBy} at={parent.liveLocationAt ? fmtDate(parent.liveLocationAt) : null} />
            <section className="card divide-y divide-line px-5">
              <Link href="/dashboard/documents" className="flex items-baseline justify-between py-4 hover:text-teal"><span>Documents</span><span className="font-semibold">Open</span></Link>
              <Link href="/dashboard/doctor" className="flex items-baseline justify-between py-4 hover:text-teal"><span>Summary for the doctor</span><span className="font-semibold">Print</span></Link>
              <Link href="/dashboard/plan" className="flex items-baseline justify-between py-4 hover:text-teal"><span>Your plan</span><span className="font-semibold">{sub ? plan(sub.planTier)!.name : "Pay per visit"}</span></Link>
            </section>
            <section className="card p-5"><h2 className="mb-3 font-semibold text-muted">WhatsApp updates</h2><Feed items={feed} /></section>
          </div>
        </div>
      </div>
    </>
  );
}
