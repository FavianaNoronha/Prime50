import type { Metadata } from "next";
import { JsonForm } from "@/components/JsonForm";
import { LiveRefresh } from "@/components/LiveRefresh";
import { Empty, PageHead } from "@/components/bits";
import { staffPage } from "@/lib/staff";
import { service } from "@/lib/catalog";
import { db } from "@/lib/db";
import { fmtDateTime, fmtDay } from "@/lib/format";
import { AXES, ratingText, stampLabel } from "@/lib/review-rules";
import { contactOf } from "@/lib/phone";

export const metadata: Metadata = { title: "Quality" };
const include = { parent: { include: { payer: true } }, booking: true, companion: { include: { user: true } } } as const;

export default async function Page() {
  await staffPage("CUSTOMERS");
  const [queue, notes, recent, avoid] = await Promise.all([
    db.visitReview.findMany({ where: { requiresOpsFollowUp: true, opsResolvedAt: null }, include, orderBy: { createdAt: "asc" } }),
    db.visitReview.findMany({ where: { companionSafetyNote: { not: null }, opsResolvedAt: null }, include, orderBy: { createdAt: "asc" } }),
    db.visitReview.findMany({ where: { overallRating: { not: null } }, include, orderBy: { createdAt: "desc" }, take: 12 }),
    db.companionPreference.findMany({ where: { preference: "DO_NOT_MATCH" }, include: { parent: true, companion: { include: { user: true } } }, orderBy: { updatedAt: "desc" } }),
  ]);
  const resolve = (id: string, label: string) => <JsonForm url={`/api/reviews/${id}/resolve`} method="PATCH" submit="Save and close"><label className="label" htmlFor={`q-${id}`}>{label}</label><textarea id={`q-${id}`} name="note" className="field" rows={3} required minLength={3} /></JsonForm>;
  return (
    <>
      <LiveRefresh />
      <PageHead title="Quality" />
      <h2 className="mb-3 font-semibold text-muted">Call these families ({queue.length})</h2>
      {queue.length ? <ul className="space-y-4">{queue.map((r) => (
        <li key={r.id} className="card grid gap-4 p-5 md:grid-cols-2">
          <div><p className="flex flex-wrap items-center gap-2 font-semibold">{r.parent.fullName} <span className="tag tag-red">{stampLabel(r.parentSentiment) ?? `${r.overallRating} out of 5`}</span></p><p>{service(r.booking.serviceType).name} with {r.companion.user.name}, {fmtDay(r.booking.scheduledAt)}</p>
            {r.commentText && <p className="mt-2">&ldquo;{r.commentText}&rdquo;</p>}{r.voiceNoteUrl && <audio controls preload="none" src={r.voiceNoteUrl} className="mt-2 w-full" aria-label="Voice review" />}
            {r.punctuality && <p className="mt-2 text-sm text-muted">{AXES.map(([k, l]) => `${l} ${r[k]}`).join(", ")}</p>}
            <p className="mt-2 text-sm">Call {r.reviewerRole === "PARENT" ? r.parent.phone ?? "number not recorded" : `${r.parent.payer.name}, ${contactOf(r.parent.payer)}`}</p></div>
          {resolve(r.id, "What was agreed? The family sees this.")}
        </li>
      ))}</ul> : <Empty>No visit needs a follow-up.</Empty>}

      <h2 className="mb-3 mt-8 font-semibold text-muted">Home-safety notes from companions ({notes.length})</h2>
      {notes.length ? <ul className="space-y-4">{notes.map((r) => <li key={r.id} className="card grid gap-4 p-5 md:grid-cols-2"><div><p className="font-semibold">{r.parent.fullName}, {r.parent.address}</p><p className="mt-1">&ldquo;{r.companionSafetyNote}&rdquo;</p><p className="mt-1 text-sm text-muted">From {r.companion.user.name}, {fmtDateTime(r.createdAt)}. The family does not see this.</p></div>{resolve(r.id, "What did you do?")}</li>)}</ul> : <Empty>No open notes.</Empty>}

      <h2 className="mb-3 mt-8 font-semibold text-muted">Do not match again</h2>
      {avoid.length ? <ul className="card divide-y divide-line px-4">{avoid.map((a) => <li key={a.id} className="py-3"><strong>{a.parent.fullName}</strong> and {a.companion.user.name}. {a.privateReason ?? "No reason given."}</li>)}</ul> : <Empty>No family has asked for this.</Empty>}

      <h2 className="mb-3 mt-8 font-semibold text-muted">Latest reviews</h2>
      {recent.length ? <ul className="card divide-y divide-line px-4">{recent.map((r) => <li key={r.id} className="py-3"><p><strong>{r.overallRating!.toFixed(1)}</strong> for {r.companion.user.name} from {r.reviewerRole === "PARENT" ? r.parent.fullName : r.parent.payer.name}. <span className="text-sm text-muted">Now {ratingText(r.companion)}</span></p>{r.commentText && <p className="text-sm">{r.commentText}</p>}{r.opsNote && <p className="text-sm text-muted">Closed: {r.opsNote}</p>}</li>)}</ul> : <Empty>No reviews yet.</Empty>}
    </>
  );
}
