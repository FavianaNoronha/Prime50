import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { PaperCheck } from "@/components/PaperCheck";
import { Avatar, Empty, PageHead } from "@/components/bits";
import { CITIES } from "@/lib/catalog";
import { db } from "@/lib/db";
import { TIERS } from "@/lib/dispatch-rules";
import { fmtDate, fmtDay } from "@/lib/format";
import { startState, whyNotYet } from "@/lib/helper";
import { LESSONS } from "@/lib/lessons";
import { contactOf } from "@/lib/phone";
import { ratingText } from "@/lib/review-rules";
import { staffPage } from "@/lib/staff";
import { ALL_DAY, DAYS, PAPERS, clock, policeOk, policeSoon, policeUntil, type PaperKind } from "@/lib/work-rules";
import { mapLink } from "@/lib/zones";

export const metadata: Metadata = { title: "Helper" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await staffPage("HELPERS");
  const c = await db.companionProfile.findUnique({ where: { id: (await params).id }, include: { user: true, papers: { orderBy: { createdAt: "desc" } }, leave: { where: { toDay: { gte: new Date().toISOString().slice(0, 10) } } } } });
  if (!c) notFound();
  const [{ passed }, stop] = await Promise.all([startState(c), whyNotYet(c)]);
  return (
    <div className="space-y-6">
      <PageHead title={c.user.name} sub={`${TIERS[c.tier].name}. ${c.qualification}. ${CITIES[c.city].label}. Speaks ${c.languages}. ${contactOf(c.user)}`} />
      <div className="flex flex-wrap items-center gap-4"><Avatar name={c.user.name} photo={c.photoUrl} big /><Link href="/admin/companions" className="link">All companions</Link></div>
      <section className="card flex flex-wrap items-center justify-between gap-4 p-5"><div><p className="font-semibold">{c.isActive ? "Active, and can take jobs" : stop.length ? "Cannot take jobs yet" : "Ready for your approval"}</p><p>{stop.length ? `Still needed: ${stop.join(", ")}.` : `${c.completedVisits} visits. ${ratingText(c)}.`}</p>{c.policeVerified && (!policeOk(c) ? <p className="font-semibold text-sos">The police check has run out, or has no date. They get no visits until a new certificate is checked.</p> : <p className={policeSoon(c) ? "font-semibold text-clay-deep" : "text-sm text-muted"}>Police check runs out on {fmtDate(policeUntil(c)!)}.{policeSoon(c) && " Ask for a new certificate now."}</p>)}</div>
        {(c.isActive || !stop.length) && <ActionButton url={`/api/admin/companions/${c.id}`} data={{ isActive: !c.isActive }} className={`btn ${c.isActive ? "btn-quiet" : "btn-primary"}`}>{c.isActive ? "Pause" : "Approve"}</ActionButton>}</section>
      <section><h2 className="mb-3 font-semibold text-muted">Papers</h2>{c.papers.length ? <ul className="grid gap-3 md:grid-cols-2">{c.papers.map((p) => { const name = PAPERS[p.kind as PaperKind].name; return (
        <li key={p.id} className="card space-y-3 p-4"><p className="flex flex-wrap items-center justify-between gap-2 font-semibold">{name}<span className={`tag ${p.status === "APPROVED" ? "tag-teal" : p.status === "REFUSED" ? "tag-red" : "tag-clay"}`}>{p.status === "APPROVED" ? `Checked by ${p.checkedBy}, ${fmtDate(p.checkedAt!)}` : p.status === "REFUSED" ? "Asked for again" : "Please check"}</span></p>
          <a className="link" href={p.fileUrl} target="_blank" rel="noreferrer">Open the {p.kind === "PHOTO" ? "photo" : "paper"}</a>{p.note && <p className="text-sm">{p.note}</p>}{p.status === "WAITING" && <PaperCheck id={p.id} name={name} until={p.kind === "POLICE"} />}</li>); })}</ul> : <Empty>No papers were sent in the app.</Empty>}</section>
      <section className="card grid gap-4 p-5 md:grid-cols-2"><div><h2 className="mb-2 font-semibold text-muted">Lessons</h2><ul>{LESSONS.map((l) => <li key={l.id}>{l.title}: {passed.has(l.id) ? "passed" : "not yet"}</li>)}</ul></div>
        <div><h2 className="mb-2 font-semibold text-muted">Works</h2><p>{c.workDays.split(",").map((d) => DAYS[Number(d)]).join(", ")}, {c.workFrom === 0 && c.workTo === ALL_DAY ? "any time" : `${clock(c.workFrom)} to ${c.workTo === ALL_DAY ? "midnight" : clock(c.workTo)}`}</p>{c.leave.map((l) => <p key={l.id}>Away {fmtDay(`${l.fromDay}T12:00:00+05:30`)} to {fmtDay(`${l.toDay}T12:00:00+05:30`)}</p>)}<p>{c.baseLat === null ? "Has not said where they set out from, so travel time is unknown." : <a className="link" target="_blank" rel="noreferrer" href={mapLink({ lat: c.baseLat, lng: c.baseLng! })}>Sets out from about here</a>}</p></div></section>
    </div>
  );
}
