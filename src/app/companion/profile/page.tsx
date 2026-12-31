import type { Metadata } from "next";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Avatar, PageHead } from "@/components/bits";
import { companionContext } from "@/lib/companion";
import { earnings, total } from "@/lib/earnings";
import { TIERS } from "@/lib/dispatch-rules";
import { ratingText, stampLabel } from "@/lib/review-rules";
import { db } from "@/lib/db";
import { fmtDate, istDate, money } from "@/lib/format";
import { ActionButton } from "@/components/ActionButton";
import { HoursForm, LeaveForm, PaperUpload } from "@/components/HelperForms";
import { StartPlace } from "@/components/HomePin";
import { baseOf } from "@/lib/nearby";
import { startState } from "@/lib/helper";
import { PAPERS, PAPER_KINDS, policeOk, policeSoon, policeUntil } from "@/lib/work-rules";
import { payRules, slotSet } from "@/lib/pay";

export const metadata: Metadata = { title: "Profile and reviews" };

export default async function Page() {
  const { user, profile: c } = await companionContext();
  const reviews = await db.visitReview.findMany({ where: { companionId: c.id, overallRating: { not: null }, OR: [{ requiresOpsFollowUp: false }, { opsResolvedAt: { not: null } }] }, orderBy: { createdAt: "desc" }, take: 20 });
  const checks = [["Photo ID", c.aadhaarVerified, ""], ["Police verification", c.policeVerified, c.policeVerifiedAt ? `, ${fmtDate(c.policeVerifiedAt)}` : ""], ["Qualification checked", c.credentialChecked, ""]] as const;
  const earned = total(await earnings(c.id));
  const [{ newest }, leave] = await Promise.all([startState(c), db.helperLeave.findMany({ where: { companionId: c.id, toDay: { gte: istDate() } }, orderBy: { fromDay: "asc" } })]);
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <PageHead title={user.name} sub={`${TIERS[c.tier].name}. ${c.qualification}. Speaks ${c.languages}.`} />
      {c.photoUrl && <Avatar name={user.name} photo={c.photoUrl} big />}
      <dl className="card grid grid-cols-3 divide-x divide-line text-center">{[["Rating", c.reviewCount ? c.rating.toFixed(1) : "New"], ["Visits", String(c.completedVisits)], ["Earned", money(earned, "INR")]].map(([k, v]) => <div key={k} className="p-4"><dt className="text-sm text-muted">{k}</dt><dd className="font-mono text-xl font-semibold">{v}</dd></div>)}</dl>
      <section className="card p-5"><h2 className="mb-3 font-semibold text-muted">Your checks</h2><ul className="space-y-2">{checks.map(([l, ok, x]) => <li key={l} className="flex items-center gap-2">{ok ? <CircleCheck size={20} className="text-teal" aria-hidden /> : <CircleAlert size={20} className="text-clay" aria-hidden />}{l}: {ok ? `done${x}` : "waiting"}</li>)}</ul></section>
      {c.penaltyFlags > 0 && <p className="rounded-[14px] bg-clay-soft p-4">{c.penaltyFlags === 1 ? "One missed visit is" : `${c.penaltyFlags} missed visits are`} noted on your profile. If that is wrong, please call our ops desk.</p>}
      <section className="card p-5"><h2 className="mb-3 font-semibold text-muted">Your papers</h2>{c.policeVerified && (!policeOk(c) || policeSoon(c)) && <p className="mb-3 rounded-lg bg-clay-soft p-3">{policeOk(c) ? `Your police check runs out on ${fmtDate(policeUntil(c)!)}. Please send a new certificate before then, so your visits do not stop.` : "Your police check has run out, so we cannot send you visits. Please send a new certificate."}</p>}<ul className="space-y-3">{PAPER_KINDS.map((k) => { const p = newest[k]; return <li key={k} className="flex flex-wrap items-center justify-between gap-3"><span className="min-w-0 flex-1 basis-52">{PAPERS[k].name}<span className="block text-sm text-muted">{!p ? "Not sent in the app" : p.status === "APPROVED" ? "Checked" : p.status === "REFUSED" ? `Please send it again: ${p.note}` : "Waiting for our desk"}</span></span><PaperUpload kind={k} again={!!p} /></li>; })}</ul></section>
      <section className="card p-5"><h2 className="mb-3 font-semibold text-muted">When you work</h2><HoursForm days={c.workDays} from={c.workFrom} to={c.workTo} set={await slotSet(c)} /></section>
      <section className="card p-5"><h2 className="mb-1 font-semibold text-muted">Where you set out from</h2><p className="mb-3">We ask people nearby first. We keep only the rough place, about 100 metres, and families never see it.</p><StartPlace city={c.city} at={baseOf(c)} /></section>
      <section className="card p-5"><h2 className="mb-3 font-semibold text-muted">Leave</h2><p className="mb-3">Take as many days as you need. Leave never lowers your level. Tell us {(await payRules()).noticeDays} days ahead if you have already accepted visits, and we find someone else and tell the family. {c.workType === "GUARANTEED" ? `You have ${(await payRules()).paidLeaveDays} paid ${(await payRules()).paidLeaveDays === 1 ? "day" : "days"} off a month.` : "Days off are not paid."}</p>{leave.length > 0 && <ul className="mb-4 divide-y divide-line">{leave.map((l) => <li key={l.id} className="flex items-center justify-between gap-3 py-2"><span>{fmtDate(`${l.fromDay}T12:00:00+05:30`)}{l.toDay !== l.fromDay && ` to ${fmtDate(`${l.toDay}T12:00:00+05:30`)}`}</span><ActionButton url={`/api/helper/leave/${l.id}`} method="DELETE">Remove</ActionButton></li>)}</ul>}<LeaveForm /></section>
      <section className="card p-5"><h2 className="mb-1 font-semibold text-muted">Reviews from finished visits</h2><p className="mb-3 text-sm text-muted">{ratingText(c)}</p>
        {reviews.length ? <ul className="divide-y divide-line">{reviews.map((r) => <li key={r.id} className="py-3"><p className="font-semibold">{stampLabel(r.parentSentiment) ?? `${r.overallRating!.toFixed(1)} out of 5`}</p>{r.commentText && <p>&ldquo;{r.commentText}&rdquo;</p>}<p className="text-sm text-muted">{fmtDate(r.createdAt)}</p></li>)}</ul> : <p className="text-muted">Reviews appear here after families send them.</p>}
      </section>
    </div>
  );
}
