import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/ActionButton";
import { CaseReply, NewCase } from "@/components/CaseTools";
import { LiveRefresh } from "@/components/LiveRefresh";
import { PageHead } from "@/components/bits";
import { homeFor, requirePage } from "@/lib/auth";
import { CASE_TOPICS, HELPER_TOPICS, dueText } from "@/lib/case-rules";
import { service } from "@/lib/catalog";
import { db } from "@/lib/db";
import { firstName, fmtDateTime, fmtDay } from "@/lib/format";

export const metadata: Metadata = { title: "Help and complaints" };

export default async function Page({ searchParams }: { searchParams: Promise<{ visit?: string }> }) {
  const user = await requirePage("PAYER", "PARENT", "COMPANION"), helper = user.role === "COMPANION";
  const [cases, visits, { visit }] = await Promise.all([
    db.supportCase.findMany({ where: { userId: user.id }, include: { owner: { select: { name: true } }, messages: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "desc" }, take: 20 }),
    db.booking.findMany({ where: { ...(helper ? { companion: { userId: user.id } } : user.role === "PARENT" ? { parent: { userId: user.id } } : { payerId: user.id }), scheduledAt: { gt: new Date(Date.now() - 60 * 86400_000) } }, include: { parent: true }, orderBy: { scheduledAt: "desc" }, take: 20 }),
    searchParams,
  ]);
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 pb-28">
      <Link href={homeFor(user.role)} className="only-senior btn btn-quiet w-fit">Home</Link>
      {cases.some((c) => c.status === "OPEN") && <LiveRefresh />}
      <PageHead title="Help and complaints" sub="You get a number and the name of the person who will answer. Before 5 pm, you hear back by 8 pm the same day. After that, by 11 the next morning." />
      <p className="rounded-[14px] bg-sos-soft p-4">In danger, or someone is hurt? Call <a className="link font-semibold" href="tel:112">112</a> first.{!helper && " Then press SOS in the app."}</p>
      {cases.length > 0 && <section className="space-y-4" aria-label="Your cases">{cases.map((c) => (
        <article key={c.id} className="card p-5"><div className="flex flex-wrap items-start justify-between gap-2"><h2 className="font-semibold"><span className="font-mono">{c.number}</span> {c.topic}</h2><span className={`tag ${c.status === "OPEN" ? "tag-clay" : "tag-teal"}`}>{c.status === "OPEN" ? "Waiting for our answer" : c.status === "ANSWERED" ? "Answered" : "Settled"}</span></div>
          {c.status === "OPEN" && <p className="mt-1">{c.owner ? <><strong>{c.owner.name}</strong> will answer</> : "Our desk will answer"} by <strong>{dueText(c.dueAt)}</strong>.{c.lateAt && <span className="font-semibold text-sos"> We are late, and we are sorry. Our desk has been told again.</span>}</p>}
          <ul className="mt-3 space-y-2">{c.messages.map((m) => <li key={m.id} className={`rounded-[14px] p-3 ${m.fromDesk ? "bg-sage" : "bg-mist"}`}><p className="whitespace-pre-line">{m.text}</p><p className="text-sm text-muted">{m.fromDesk ? firstName(m.byName) : "You"}, {fmtDateTime(m.createdAt)}</p></li>)}</ul>
          {c.status !== "CLOSED" && <CaseReply id={c.id} label="Add something" submit="Send" />}
          {c.status === "ANSWERED" && <div className="mt-3"><ActionButton url={`/api/cases/${c.id}`} data={{ close: true }}>This is settled</ActionButton></div>}
          {c.status === "CLOSED" && <details className="mt-3"><summary className="link cursor-pointer">Not settled after all?</summary><CaseReply id={c.id} label="What is still wrong?" submit="Open it again" /></details>}
        </article>))}</section>}
      <section className="card p-5"><h2 className="display mb-3 text-3xl">Tell us</h2><NewCase topics={helper ? HELPER_TOPICS : CASE_TOPICS} visit={visits.some((v) => v.id === visit) ? visit : undefined} visits={visits.map((v) => ({ id: v.id, label: `${fmtDay(v.scheduledAt)}: ${service(v.serviceType).name}, ${firstName(v.parent.fullName)}` }))} /></section>
    </div>
  );
}
