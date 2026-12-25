import type { VisitReview } from "@prisma/client";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgeCheck, Check, MapPin } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { PayButton } from "@/components/Checkout";
import { Feed } from "@/components/Feed";
import { LiveRefresh } from "@/components/LiveRefresh";
import { EasyBar } from "@/components/MemberShell";
import { ReportView } from "@/components/ReportView";
import { FamilyReview, StampReview, type SavedReview } from "@/components/Reviews";
import { Avatar, PageHead } from "@/components/bits";
import { parentScope } from "@/lib/access";
import { canReview } from "@/lib/booking-state";
import { ratingText } from "@/lib/review-rules";
import { PAYMENT_LABEL, STATUS_FLOW, STATUS_LABEL, service } from "@/lib/catalog";
import { db } from "@/lib/db";
import { firstName, fmtDateTime, fmtDay, fmtTime, money, parseJson } from "@/lib/format";
import { memberContext } from "@/lib/member";

export const metadata: Metadata = { title: "Visit" };

const saved = (r: VisitReview): SavedReview => ({
  overall: r.overallRating!, comment: r.commentText, sentiment: r.parentSentiment,
  axes: r.punctuality ? { punctuality: r.punctuality, empathy: r.empathy!, navigation: r.navigation!, reportClarity: r.reportClarity!, communication: r.communication! } : null,
});

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await memberContext();
  const b = await db.booking.findFirst({ where: { id: (await params).id, parent: parentScope(user) }, include: { parent: true, companion: { include: { user: true } }, report: true, reviews: { where: { overallRating: { not: null } } } } });
  if (!b) notFound();
  const pref = b.companionId ? await db.companionPreference.findUnique({ where: { parentId_companionId: { parentId: b.parentId, companionId: b.companionId } } }) : null;
  const mine = b.reviews.find((r) => r.reviewerRole === user.role), theirs = b.reviews.find((r) => r.reviewerRole !== user.role);
  const feed = await db.notificationLog.findMany({ where: { bookingId: b.id, userId: b.payerId }, orderBy: { createdAt: "desc" } });
  const s = service(b.serviceType);
  const at = (STATUS_FLOW as readonly string[]).indexOf(b.status);
  const times = [b.createdAt, b.assignedAt, b.enRouteAt, b.checkInAt, b.checkOutAt, b.report?.publishedToFamilyAt];
  const isHospital = b.serviceType === "OPD_ESCORT" || b.serviceType === "EMERGENCY_SUPPORT";
  const checklist = parseJson<{ label: string; done: boolean }[]>(b.checklistJson, []);
  const owes = ["UNPAID", "PAY_LATER"].includes(b.paymentStatus) && b.status !== "CANCELLED";
  const report = b.report?.publishedToFamilyAt ? b.report : null;
  const live = !["REPORT_SENT", "CANCELLED"].includes(b.status);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-28">
      {live && <LiveRefresh seconds={6} />}
      <EasyBar user={user} parent={b.parent} />
      <PageHead title={`${s.name} for ${firstName(b.parent.fullName)}`} sub={`${fmtDateTime(b.scheduledAt)}, ${b.hospitalOrLocation}`} />
      {owes && <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[14px] bg-clay-soft p-4"><p><strong>{money(b.priceAmount, b.currency)} to pay</strong> before the visit.</p><PayButton what={{ kind: "booking", bookingId: b.id }}>Pay now</PayButton></div>}

      <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          {b.status === "CANCELLED" ? <div className="card p-5"><p className="text-lg font-semibold">This visit was cancelled.</p>{b.paymentStatus === "REFUND_DUE" && <p>Your refund of {money(b.priceAmount, b.currency)} is being arranged.</p>}</div> : (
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
                        {st === "IN_PROGRESS" && done && b.checkInLat != null && <a className="link inline-flex items-center gap-1 text-sm" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${b.checkInLat}&mlon=${b.checkInLng}#map=16/${b.checkInLat}/${b.checkInLng}`}><MapPin size={15} aria-hidden /> Check-in location</a>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
          {report && <section className="card p-5"><h2 className="display mb-3 text-3xl">Visit report</h2><ReportView r={report} /></section>}
          {canReview(b.status) && b.companion && <>
            <div className="only-family"><FamilyReview key={mine?.id ?? "new"} bookingId={b.id} companion={firstName(b.companion.user.name)} mine={mine ? saved(mine) : null} theirs={theirs ? { ...saved(theirs), voiceUrl: theirs.voiceNoteUrl } : null} theirName={theirs?.reviewerRole === "PARENT" ? firstName(b.parent.fullName) : "The family"} pref={pref?.preference ?? "NEUTRAL"} /></div>
            {!mine && <div className="only-senior"><StampReview bookingId={b.id} companion={firstName(b.companion.user.name)} when={fmtDay(b.scheduledAt)} /></div>}
          </>}
          {at >= 3 && checklist.length > 0 && <section className="card p-5"><h2 className="mb-3 font-semibold text-muted">What was done</h2><ul className="space-y-2">{checklist.map((c) => <li key={c.label} className={`flex gap-2 ${c.done ? "" : "text-muted"}`}><Check size={18} className={`mt-1 shrink-0 ${c.done ? "text-teal" : "opacity-0"}`} aria-hidden />{c.label}{!c.done && " (not yet)"}</li>)}</ul></section>}
        </div>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="mb-3 font-semibold text-muted">Companion</h2>
            {b.companion ? (
              <>
                <div className="flex items-center gap-3"><Avatar name={b.companion.user.name} big /><div><p className="text-lg font-semibold">{b.companion.user.name}</p><p className="text-sm">{b.companion.qualification}</p><p className="text-sm">{ratingText(b.companion)}. {b.companion.completedVisits} visits</p></div></div>
                <p className="mt-3 flex items-center gap-1.5 text-sm"><BadgeCheck size={18} className="text-teal" aria-hidden /> Aadhaar KYC and police check done</p>
                {b.companion.user.phone && live && <a href={`tel:${b.companion.user.phone.replace(/\s/g, "")}`} className="btn btn-primary mt-4 w-full">Call {firstName(b.companion.user.name)}</a>}
              </>
            ) : <p>We are matching someone who speaks {b.parent.languages.split(",")[0]}. You will see their name and checks here.</p>}
          </section>
          <section className="card p-5 text-sm"><p className="flex justify-between"><span className="text-muted">Payment</span><strong>{PAYMENT_LABEL[b.paymentStatus]}</strong></p>{b.specialNotes && <p className="mt-3"><span className="text-muted">Notes:</span> {b.specialNotes}</p>}
            {["PENDING", "ASSIGNED"].includes(b.status) && <div className="mt-4"><ActionButton url={`/api/bookings/${b.id}/status`} data={{ status: "CANCELLED" }} confirm="Cancel this visit?">Cancel visit</ActionButton></div>}
          </section>
          <section className="card p-5"><h2 className="mb-3 font-semibold text-muted">WhatsApp updates</h2><Feed items={feed} /></section>
        </div>
      </div>
    </div>
  );
}
