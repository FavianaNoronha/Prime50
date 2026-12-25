import type { Metadata } from "next";
import { CircleAlert, CircleCheck } from "lucide-react";
import { PageHead } from "@/components/bits";
import { service } from "@/lib/catalog";
import { companionContext } from "@/lib/companion";
import { TIERS } from "@/lib/dispatch-rules";
import { ratingText, stampLabel } from "@/lib/review-rules";
import { db } from "@/lib/db";
import { firstName, fmtDate, money } from "@/lib/format";

export const metadata: Metadata = { title: "Profile and reviews" };

export default async function Page() {
  const { user, profile: c } = await companionContext();
  const reviews = await db.visitReview.findMany({ where: { companionId: c.id, overallRating: { not: null }, OR: [{ requiresOpsFollowUp: false }, { opsResolvedAt: { not: null } }] }, orderBy: { createdAt: "desc" }, take: 20 });
  const done = await db.booking.findMany({ where: { companionId: c.id, status: { in: ["COMPLETED", "REPORT_SENT"] } }, include: { parent: true }, orderBy: { scheduledAt: "desc" } });
  const checks = [["Aadhaar KYC", c.aadhaarVerified, ""], ["Police verification", c.policeVerified, c.policeVerifiedAt ? `, ${fmtDate(c.policeVerifiedAt)}` : ""], ["Qualification checked", c.credentialChecked, ""]] as const;
  const extra = await db.bookingEvent.findMany({ where: { companionId: c.id, payoutInr: { gt: 0 } }, include: { booking: { include: { parent: true } } }, orderBy: { createdAt: "desc" } });
  const ready = extra.reduce((n, e) => n + e.payoutInr, 0) + done.filter((b) => b.status === "REPORT_SENT").reduce((n, b) => n + service(b.serviceType).payoutInr, 0);
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <PageHead title={user.name} sub={`${TIERS[c.tier].name}. ${c.qualification}. Speaks ${c.languages}.`} />
      <dl className="card grid grid-cols-3 divide-x divide-line text-center">{[["Rating", c.reviewCount ? c.rating.toFixed(1) : "New"], ["Visits", String(c.completedVisits)], ["To be paid", money(ready, "INR")]].map(([k, v]) => <div key={k} className="p-4"><dt className="text-sm text-muted">{k}</dt><dd className="font-mono text-xl font-semibold">{v}</dd></div>)}</dl>
      <section className="card p-5"><h2 className="mb-3 font-semibold text-muted">Your checks</h2><ul className="space-y-2">{checks.map(([l, ok, x]) => <li key={l} className="flex items-center gap-2">{ok ? <CircleCheck size={20} className="text-teal" aria-hidden /> : <CircleAlert size={20} className="text-clay" aria-hidden />}{l}: {ok ? `done${x}` : "waiting"}</li>)}</ul></section>
      {c.penaltyFlags > 0 && <p className="rounded-[14px] bg-clay-soft p-4">{c.penaltyFlags === 1 ? "One missed visit is" : `${c.penaltyFlags} missed visits are`} noted on your profile. If that is wrong, please call our ops desk.</p>}
      <section className="card p-5"><h2 className="mb-1 font-semibold text-muted">Reviews from finished visits</h2><p className="mb-3 text-sm text-muted">{ratingText(c)}</p>
        {reviews.length ? <ul className="divide-y divide-line">{reviews.map((r) => <li key={r.id} className="py-3"><p className="font-semibold">{stampLabel(r.parentSentiment) ?? `${r.overallRating!.toFixed(1)} out of 5`}</p>{r.commentText && <p>&ldquo;{r.commentText}&rdquo;</p>}<p className="text-sm text-muted">{fmtDate(r.createdAt)}</p></li>)}</ul> : <p className="text-muted">Reviews appear here after families send them.</p>}
      </section>
      <section className="card p-5"><h2 className="mb-3 font-semibold text-muted">Earnings</h2>
        {extra.length > 0 && <ul className="divide-y divide-line border-b border-line">{extra.map((e) => <li key={e.id} className="flex justify-between gap-3 py-3"><span>{e.kind === "OVERTIME" ? "Extra hour" : "Cancelled visit, your time and travel"}, {firstName(e.booking.parent.fullName)}<span className="block text-sm text-muted">{fmtDate(e.createdAt)}</span></span><span className="font-mono">{money(e.payoutInr, "INR")}</span></li>)}</ul>}
        {done.length ? <ul className="divide-y divide-line">{done.map((b) => <li key={b.id} className="flex justify-between gap-3 py-3"><span>{service(b.serviceType).name}, {firstName(b.parent.fullName)}<span className="block text-sm text-muted">{fmtDate(b.scheduledAt)}{b.status === "COMPLETED" && ". Send the report to release this"}</span></span><span className="font-mono">{money(service(b.serviceType).payoutInr, "INR")}</span></li>)}</ul> : <p className="text-muted">Finished visits show here with what you earned.</p>}
      </section>
    </div>
  );
}
