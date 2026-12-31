import type { VisitReview } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, MapPin } from "lucide-react";
import { PayButton } from "@/components/Checkout";
import { Feed } from "@/components/Feed";
import { needsRide } from "@/lib/rides";
import { RideCard } from "@/components/RideCard";
import { LiveMap } from "@/components/LiveMap";
import { AREA_AT, pointOf } from "@/lib/zones";
import { LiveRefresh } from "@/components/LiveRefresh";
import { LocationConsent } from "@/components/LocationConsent";
import { ReportView } from "@/components/ReportView";
import { FamilyReview, StampReview, type SavedReview } from "@/components/Reviews";
import { SpendingList } from "@/components/Spending";
import { CallLink, CancelVisit, MoveVisit, OvertimeAsk } from "@/components/VisitChange";
import { HelperCard, Replacement } from "@/components/HelperCard";
import { PageHead } from "@/components/bits";
import { parentScope } from "@/lib/access";
import { payRules } from "@/lib/pay";
import { NO_SHOW_AFTER_MIN, amountDue, baseDue, overtimePrice, rescheduleProblem } from "@/lib/booking-rules";
import { activePlan } from "@/lib/bookings";
import { canReview } from "@/lib/booking-state";
import { PAYMENT_LABEL, STATUS_FLOW, STATUS_LABEL, service } from "@/lib/catalog";
import { db } from "@/lib/db";
import { firstName, fmtDateTime, fmtDay, fmtTime, money, parseJson } from "@/lib/format";
import { memberContext } from "@/lib/member";
import { startCode } from "@/lib/start-code";

export const metadata: Metadata = { title: "Visit" };

const saved = (r: VisitReview): SavedReview => ({
  overall: r.overallRating!, comment: r.commentText, sentiment: r.parentSentiment,
  axes: r.punctuality ? { punctuality: r.punctuality, empathy: r.empathy!, navigation: r.navigation!, reportClarity: r.reportClarity!, communication: r.communication! } : null,
});

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await memberContext();
  const b = await db.booking.findFirst({ where: { id: (await params).id, parent: parentScope(user) }, include: { parent: true, companion: { include: { user: true } }, report: true, offers: { where: { status: "OPEN" } }, expenses: { orderBy: { createdAt: "desc" } }, events: { orderBy: { createdAt: "desc" } }, reviews: { where: { overallRating: { not: null } } } } });
  if (!b) notFound();
  const pref = b.companionId ? await db.companionPreference.findUnique({ where: { parentId_companionId: { parentId: b.parentId, companionId: b.companionId } } }) : null;
  const mine = b.reviews.find((r) => r.reviewerRole === user.role), theirs = b.reviews.find((r) => r.reviewerRole !== user.role);
  const feed = await db.notificationLog.findMany({ where: { bookingId: b.id, userId: b.payerId }, orderBy: { createdAt: "desc" } });
  const missed = await db.bookingEvent.findFirst({ where: { bookingId: b.id, kind: "NO_SHOW" }, orderBy: { createdAt: "desc" }, include: { companion: { include: { user: true } } } });
  const before = b.companionId ? await db.booking.count({ where: { parentId: b.parentId, companionId: b.companionId, id: { not: b.id }, status: { in: ["COMPLETED", "REPORT_SENT"] } } }) : 0;
  const s = service(b.serviceType);
  const at = (STATUS_FLOW as readonly string[]).indexOf(b.status);
  const times = [b.createdAt, b.assignedAt, b.enRouteAt, b.checkInAt, b.checkOutAt, b.report?.publishedToFamilyAt];
  const isHospital = b.serviceType === "OPD_ESCORT" || b.serviceType === "EMERGENCY_SUPPORT";
  const checklist = parseJson<{ label: string; done: boolean }[]>(b.checklistJson, []);
  const due = amountDue(b), first = firstName(b.parent.fullName);
  const sub = b.overtimeStatus === "REQUESTED" ? await activePlan(b.payerId) : null;
  const refusal = b.refusedAt ? b.events.find((e) => e.kind === "REFUSED_AT_DOOR") : null;
  const canCancel = ["PENDING", "ASSIGNED", "EN_ROUTE"].includes(b.status);
  const lateBy = Date.now() - b.scheduledAt.getTime();
  const report = b.report?.publishedToFamilyAt ? b.report : null;
  const live = !["REPORT_SENT", "CANCELLED"].includes(b.status), canMoveRide = live && b.status !== "COMPLETED";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-28">
      {live && <LiveRefresh seconds={6} />}
      <PageHead title={`${s.name} for ${firstName(b.parent.fullName)}`} sub={`${fmtDateTime(b.scheduledAt)}, ${b.doctorName ? `${b.doctorName}, ` : ""}${b.hospitalOrLocation}`} />
      {b.overtimeStatus === "REQUESTED" && b.status === "IN_PROGRESS" && b.companion && <OvertimeAsk id={b.id} companion={firstName(b.companion.user.name)} member={first} price={overtimePrice(b.currency, (await payRules()).familyHalfHourInr, sub?.planTier)} currency={b.currency} />}
      {refusal && b.companion && <section role="alert" className="mb-6 space-y-3 rounded-[14px] bg-clay-soft p-4"><p className="text-lg font-semibold">{firstName(b.companion.user.name)} is at the door, but {first} would rather not go</p><p>{refusal.note ? <>&ldquo;{refusal.note}&rdquo; </> : null}A word from you often helps. Arrived at {fmtTime(refusal.createdAt)}. {refusal.lat !== null && <a className="link" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${refusal.lat},${refusal.lng}`}>Where they are</a>}{refusal.photoUrl && <> <a className="link" target="_blank" rel="noreferrer" href={refusal.photoUrl}>Photo</a></>}</p><div className="flex flex-wrap gap-3"><CallLink phone={b.parent.phone} className="btn btn-primary">Call {first}</CallLink><CallLink phone={b.companion.user.phone}>Call {firstName(b.companion.user.name)}</CallLink><CancelVisit id={b.id} reason="PARENT_REFUSED_AT_DOOR" label="Let them stay home" title="Let them stay home?" confirm="End this visit" /></div></section>}
      {b.escalatedAt && live && <p role="alert" className="mb-6 rounded-[14px] bg-sos p-4 font-semibold text-white">A medical emergency was raised at {fmtTime(b.escalatedAt)}. Our emergency desk is on it, and {b.companion?.user.name ?? "your helper"} is with {first}.</p>}
      {missed?.companion && ["PENDING", "ASSIGNED", "EN_ROUTE"].includes(b.status) && <Replacement missed={firstName(missed.companion.user.name)} now={b.companion && { name: b.companion.user.name, photo: b.companion.photoUrl, phone: b.companion.user.phone }} eta={b.etaAt && fmtTime(b.etaAt)} visitAt={fmtTime(b.scheduledAt)} nameBy={b.backupDueAt && fmtTime(b.backupDueAt)} />}
      {b.companion && ["ASSIGNED", "EN_ROUTE"].includes(b.status) && <section className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-[14px] bg-sage p-4"><p><span className="block text-sm">Start code</span><strong className="font-mono text-3xl tracking-[0.2em]">{startCode(b)}</strong></p><p className="min-w-0 flex-1 basis-60">Check the face against the photo, then give this to {firstName(b.companion.user.name)} at the door. Never give it over the phone.</p></section>}
      {due > 0 && <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[14px] bg-clay-soft p-4"><p><strong>{money(due, b.currency)} to pay</strong>{b.status === "CANCELLED" ? " for the late cancellation." : !baseDue(b) ? " for the extra time." : b.paymentStatus === "PAY_LATER_INVOICE" ? ". The visit goes ahead, and you can pay after." : " before the visit."}</p><PayButton what={{ kind: "booking", bookingId: b.id }} currency={b.currency}>Pay now</PayButton></div>}

      <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          {b.status === "CANCELLED" ? <div className="card p-5"><p className="text-lg font-semibold">This visit was cancelled.</p>{b.cancellationReason === "MEDICAL_EMERGENCY_WAIVER" && <p>Nothing was charged. We hope {first} is better soon.</p>}{b.refundAmount > 0 && <p>Your refund of {money(b.refundAmount, b.currency)} {b.paymentStatus === "REFUNDED" ? "has been sent" : "is being arranged"}.</p>}</div> : (
            <section className="card p-5" aria-label="Progress">
              <ol>
                {STATUS_FLOW.map((st, i) => {
                  const done = i <= at, now = i === at;
                  const label = st === "IN_PROGRESS" && !isHospital ? "Visit started" : st === "COMPLETED" && !isHospital ? "Visit finished" : STATUS_LABEL[st];
                  return (
                    <li key={st} aria-current={now ? "step" : undefined} className="relative flex gap-4 pb-5 last:pb-0">
                      {i < STATUS_FLOW.length - 1 && <span aria-hidden className={`absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-0.5 ${i < at ? "bg-teal" : "bg-[#cfd9d4]"}`} />}
                      <span aria-hidden className={`flex size-7 shrink-0 items-center justify-center rounded-full ${done ? "bg-teal text-white" : "border-2 border-[#8a9a93] bg-white"}`}>{done && <Check size={16} strokeWidth={3} />}</span>
                      <div className={now ? "font-bold" : done ? "" : "text-muted"}><p>{label}</p>{done && times[i] && <p className="font-mono text-sm font-normal text-muted">{fmtTime(times[i])}</p>}
                        {st === "EN_ROUTE" && now && b.etaAt && !b.arrivedAt && <p className="font-normal">Expected by {fmtTime(b.etaAt)}</p>}
                        {st === "IN_PROGRESS" && done && b.startProof && <p className="text-sm font-normal">{b.startProof === "CODE" ? "Started with your code" : "Started without the code"}</p>}
                        {st === "EN_ROUTE" && b.arrivedAt && <p className="font-normal">Arrived at {fmtTime(b.arrivedAt)}</p>}
                        {st === "PENDING" && now && <p className="text-sm font-normal">{b.offers.length ? "We have asked a helper and are waiting for their answer." : "We are looking for the right helper."}</p>}
                        {st === "IN_PROGRESS" && done && b.checkInLat != null && <a className="link inline-flex items-center gap-1 text-sm" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${b.checkInLat}&mlon=${b.checkInLng}#map=16/${b.checkInLat}/${b.checkInLng}`}><MapPin size={15} aria-hidden /> Check-in location</a>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
          {["EN_ROUTE", "IN_PROGRESS"].includes(b.status) && b.companion && <LiveMap visit={{ id: b.id, status: b.status, companion: firstName(b.companion.user.name) }} member={first} home={pointOf(b.parent)} area={AREA_AT[b.parent.city]} />}
          {report && <section className="card p-5"><h2 className="display mb-3 text-3xl">Visit report</h2><ReportView r={report} /></section>}
          {canReview(b.status) && b.companion && <>
            <div className="only-family"><FamilyReview key={mine?.id ?? "new"} bookingId={b.id} companion={firstName(b.companion.user.name)} mine={mine ? saved(mine) : null} theirs={theirs ? { ...saved(theirs), voiceUrl: theirs.voiceNoteUrl } : null} theirName={theirs?.reviewerRole === "PARENT" ? firstName(b.parent.fullName) : "The family"} pref={pref?.preference ?? "NEUTRAL"} /></div>
            {!mine && <div className="only-senior"><StampReview bookingId={b.id} companion={firstName(b.companion.user.name)} when={fmtDay(b.scheduledAt)} /></div>}
          </>}
          {at >= 3 && checklist.length > 0 && <section className="card p-5"><h2 className="mb-3 font-semibold text-muted">What was done</h2><ul className="space-y-2">{checklist.map((c) => <li key={c.label} className={`flex gap-2 ${c.done ? "" : "text-muted"}`}><Check size={18} className={`mt-1 shrink-0 ${c.done ? "text-teal" : "opacity-0"}`} aria-hidden />{c.label}{!c.done && " (not yet)"}</li>)}</ul></section>}
        </div>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="mb-3 font-semibold text-muted">Helper</h2>
            {b.companion ? (
              <>
                {b.helperNote && live && !missed && <p className="mb-3 rounded-lg bg-clay-soft p-3">{b.helperNote}{!rescheduleProblem(b) && " You can also move the visit to another day."}</p>}
                <HelperCard c={b.companion} before={before} member={first} />
                {b.companion.user.phone && live && <a href={`tel:${b.companion.user.phone.replace(/\s/g, "")}`} className="btn btn-primary mt-4 w-full">Call {firstName(b.companion.user.name)}</a>}
              </>
            ) : <p>We are matching someone who speaks {b.parent.languages.split(",")[0]}. You will see their name and checks here.</p>}
          </section>
          <section className="card p-5 text-sm"><p className="flex justify-between"><span className="text-muted">Payment</span><strong>{PAYMENT_LABEL[b.paymentStatus]}</strong></p>{b.goodwillUsed > 0 && <p className="mt-2 flex justify-between"><span className="text-muted">Goodwill credit used</span><strong>{money(b.goodwillUsed, b.currency)}</strong></p>}{b.overtimeMin + b.overtimeHours > 0 && <p className="mt-2 flex justify-between"><span className="text-muted">Extra time</span><strong>{b.overtimeMin + b.overtimeHours * 60} min{b.addOnAmount ? `, ${money(b.addOnAmount, b.currency)}` : ", included"}</strong></p>}{b.refundAmount > 0 && b.status !== "CANCELLED" && <p className="mt-2 flex justify-between"><span className="text-muted">Refund</span><strong>{money(b.refundAmount, b.currency)} {b.paymentStatus === "REFUNDED" ? "sent" : "being arranged"}</strong></p>}{b.specialNotes && <p className="mt-3"><span className="text-muted">Notes:</span> {b.specialNotes}</p>}
            {canCancel && !b.refusedAt && <div className="mt-4 flex flex-wrap gap-2">{!rescheduleProblem(b) && <MoveVisit id={b.id} companion={b.companion ? firstName(b.companion.user.name) : null} />}<CancelVisit id={b.id} />{b.companion && lateBy >= NO_SHOW_AFTER_MIN * 60_000 && <CancelVisit id={b.id} reason="COMPANION_NO_SHOW" label={`${firstName(b.companion.user.name)} did not come`} title="Send someone else?" confirm="Send someone else" className="btn btn-sos" />}</div>}
          </section>
          {needsRide(b.serviceType) && canMoveRide && <RideCard id={b.id} ride={b.ride} vehicle={b.vehicle} />}
          {b.expenses.length > 0 && <section className="card p-5"><h2 className="font-semibold text-muted">Spent on this visit</h2><SpendingList items={b.expenses} can="settle" /></section>}
          {live && <LocationConsent parentId={b.parentId} name={first} by={b.parent.liveLocationBy} at={b.parent.liveLocationAt ? fmtDay(b.parent.liveLocationAt) : null} />}
          <Link href={`/help?visit=${b.id}`} className="btn btn-quiet w-full">Something wrong with this visit?</Link>
          <section className="card p-5"><h2 className="mb-3 font-semibold text-muted">WhatsApp updates</h2><Feed items={feed} /></section>
        </div>
      </div>
    </div>
  );
}
