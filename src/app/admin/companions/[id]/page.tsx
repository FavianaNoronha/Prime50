import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { PaperCheck } from "@/components/PaperCheck";
import { Avatar, Empty, PageHead } from "@/components/bits";
import { CITIES } from "@/lib/catalog";
import { db } from "@/lib/db";
import { TIERS } from "@/lib/dispatch-rules";
import { JsonForm } from "@/components/JsonForm";
import { LevelTag } from "@/components/Pay";
import { QUIET_DAYS, monthSheet, payRules, quietFamilies, trackOf } from "@/lib/pay";
import { LEVEL_KEYS, LEVEL_NAME, asLevel, keptFor, monthOf, qualityOk } from "@/lib/pay-rules";
import { isOwner, mayOpen } from "@/lib/staff-rules";
import { fmtDate, fmtDay, istDate, money } from "@/lib/format";
import { startState, whyNotYet } from "@/lib/helper";
import { LESSONS } from "@/lib/lessons";
import { contactOf } from "@/lib/phone";
import { ratingText } from "@/lib/review-rules";
import { staffPage } from "@/lib/staff";
import { PAPERS, policeOk, policeSoon, policeUntil, type PaperKind, hoursText } from "@/lib/work-rules";
import { mapLink } from "@/lib/zones";

export const metadata: Metadata = { title: "Helper" };

const NAMES: Record<string, string> = { ...LEVEL_NAME, FLEXIBLE: "Flexible", GUARANTEED: "Guaranteed" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const staff = await staffPage("HELPERS");
  const c = await db.companionProfile.findUnique({ where: { id: (await params).id }, include: { user: true, papers: { orderBy: { createdAt: "desc" } }, leave: { where: { toDay: { gte: new Date().toISOString().slice(0, 10) } } } } });
  if (!c) notFound();
  const [{ passed }, stop] = await Promise.all([startState(c), whyNotYet(c)]);
  const rules = await payRules(), level = asLevel(c.payLevel);
  const [sheet, quiet, track, changes] = await Promise.all([monthSheet(c.id, monthOf(istDate()), rules), quietFamilies(c.id), trackOf(c, rules), db.levelChange.findMany({ where: { companionId: c.id }, orderBy: { createdAt: "desc" }, take: 10 })]);
  return (
    <div className="space-y-6">
      <PageHead title={c.user.name} sub={`${TIERS[c.tier].name}. ${c.qualification}. ${CITIES[c.city].label}. Speaks ${c.languages}. ${contactOf(c.user)}`} />
      <div className="flex flex-wrap items-center gap-4"><Avatar name={c.user.name} photo={c.photoUrl} big /><Link href="/admin/companions" className="link">All companions</Link></div>
      <section className="card flex flex-wrap items-center justify-between gap-4 p-5"><div><p className="font-semibold">{c.isActive ? "Active, and can take jobs" : stop.length ? "Cannot take jobs yet" : "Ready for your approval"}</p><p>{stop.length ? `Still needed: ${stop.join(", ")}.` : `${c.completedVisits} visits. ${ratingText(c)}.`}</p>{c.policeVerified && (!policeOk(c) ? <p className="font-semibold text-sos">The police check has run out, or has no date. They get no visits until a new certificate is checked.</p> : <p className={policeSoon(c) ? "font-semibold text-clay-deep" : "text-sm text-muted"}>Police check runs out on {fmtDate(policeUntil(c)!)}.{policeSoon(c) && " Ask for a new certificate now."}</p>)}</div>
        {(c.isActive || !stop.length) && <ActionButton url={`/api/admin/companions/${c.id}`} data={{ isActive: !c.isActive }} className={`btn ${c.isActive ? "btn-quiet" : "btn-primary"}`}>{c.isActive ? "Pause" : "Approve"}</ActionButton>}</section>
      <section className="card grid gap-5 p-5 md:grid-cols-2"><div><h2 className="mb-2 flex flex-wrap items-center gap-2 font-semibold text-muted">This month <LevelTag level={level} /></h2><p>{sheet.visits} {sheet.visits === 1 ? "visit" : "visits"} on {sheet.days} {sheet.days === 1 ? "day" : "days"}. In all {track.visits} visits, {track.timed ? `${track.onTime}% on time` : "no arrival times yet"}, {keptFor(track, 3)} {keptFor(track, 3) === 1 ? "family" : "families"} kept for 3 months.</p>
          {!qualityOk(rules.levels[level], track) && <p className="mt-2 rounded-lg bg-clay-soft p-3">Below the rating or on-time mark for {LEVEL_NAME[level]}. Please talk with them. Nothing changes by itself.</p>}
          {quiet.length > 0 && <div className="mt-3"><h3 className="font-semibold">Families who have gone quiet</h3><p className="text-sm text-muted">Nothing for {QUIET_DAYS} days and nothing booked. Please ring them and ask how things are.</p><ul className="mt-1">{quiet.map((q) => <li key={q.id}>{q.name}: {q.visits} visits, last on {fmtDate(q.last)}</li>)}</ul></div>}
          {changes.length > 0 && <details className="mt-3"><summary className="link cursor-pointer">Changes</summary><ul className="mt-1 text-sm">{changes.map((x) => <li key={x.id}>{fmtDate(x.createdAt)}: {NAMES[x.from] ?? x.from} to {NAMES[x.to] ?? x.to}. {x.reason}. {x.byName}</li>)}</ul></details>}</div>
        {mayOpen(staff, "MONEY") && <div className="space-y-3"><p><Link className="link" href={`/admin/payouts/months?helper=${c.id}#sheet`}>See their pay</Link></p><p>{c.workType === "GUARANTEED" ? `Guaranteed minimum of ${money(rules.guaranteeInr, "INR")} a month since ${fmtDate(`${c.guaranteedFrom}T12:00:00+05:30`)}.` : "Flexible: chooses slots, paid for each visit."}</p>
          {isOwner(staff) && (c.workType === "GUARANTEED" ? <ActionButton url={`/api/admin/companions/${c.id}/work-type`} data={{ workType: "FLEXIBLE" }} confirm="End the guarantee today?" className="btn btn-quiet">End the guarantee</ActionButton>
            : <details><summary className="link cursor-pointer">Give a guaranteed minimum</summary><p className="mt-2 text-sm">They keep every working day free for us and get at least {money(rules.guaranteeInr, "INR")} a month. This may make them an employee by law. Please ask a labour lawyer before the first one.</p><JsonForm url={`/api/admin/companions/${c.id}/work-type`} method="PATCH" extra={{ workType: "GUARANTEED" }} submit="Start the guarantee" className="mt-3 space-y-3"><div><label className="label" htmlFor="g-from">First day</label><input id="g-from" name="from" type="date" className="field" required /></div></JsonForm></details>)}
          <details><summary className="link cursor-pointer">Change their level</summary><p className="mt-2 text-sm text-muted">Talk with them first. They are sent the reason you write.</p><JsonForm key={level} url={`/api/admin/companions/${c.id}/level`} method="PATCH" submit="Change level" className="mt-3 space-y-3"><div><label className="label" htmlFor="k-level">Level</label><select id="k-level" name="level" className="field" defaultValue={level}>{LEVEL_KEYS.map((k) => <option key={k} value={k}>{LEVEL_NAME[k]}</option>)}</select></div><div><label className="label" htmlFor="k-why">Reason</label><input id="k-why" name="reason" className="field" required minLength={5} maxLength={300} /></div></JsonForm></details></div>}</section>
      <section><h2 className="mb-3 font-semibold text-muted">Papers</h2>{c.papers.length ? <ul className="grid gap-3 md:grid-cols-2">{c.papers.map((p) => { const name = PAPERS[p.kind as PaperKind].name; return (
        <li key={p.id} className="card space-y-3 p-4"><p className="flex flex-wrap items-center justify-between gap-2 font-semibold">{name}<span className={`tag ${p.status === "APPROVED" ? "tag-teal" : p.status === "REFUSED" ? "tag-red" : "tag-clay"}`}>{p.status === "APPROVED" ? `Checked by ${p.checkedBy}, ${fmtDate(p.checkedAt!)}` : p.status === "REFUSED" ? "Asked for again" : "Please check"}</span></p>
          <a className="link" href={p.fileUrl} target="_blank" rel="noreferrer">Open the {p.kind === "PHOTO" ? "photo" : "paper"}</a>{p.note && <p className="text-sm">{p.note}</p>}{p.status === "WAITING" && <PaperCheck id={p.id} name={name} until={p.kind === "POLICE"} />}</li>); })}</ul> : <Empty>No papers were sent in the app.</Empty>}</section>
      <section className="card grid gap-4 p-5 md:grid-cols-2"><div><h2 className="mb-2 font-semibold text-muted">Lessons</h2><ul>{LESSONS.map((l) => <li key={l.id}>{l.title}: {passed.has(l.id) ? "passed" : "not yet"}</li>)}</ul></div>
        <div><h2 className="mb-2 font-semibold text-muted">Works</h2><p>{hoursText(c)}</p>{c.leave.map((l) => <p key={l.id}>Away {fmtDay(`${l.fromDay}T12:00:00+05:30`)} to {fmtDay(`${l.toDay}T12:00:00+05:30`)}</p>)}<p>{c.baseLat === null ? "Has not said where they set out from, so travel time is unknown." : <a className="link" target="_blank" rel="noreferrer" href={mapLink({ lat: c.baseLat, lng: c.baseLng! })}>Sets out from about here</a>}</p></div></section>
    </div>
  );
}
