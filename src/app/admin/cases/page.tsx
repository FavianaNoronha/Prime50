import type { Metadata } from "next";
import { CaseOwner, CaseReply } from "@/components/CaseTools";
import { LiveRefresh } from "@/components/LiveRefresh";
import { Empty, PageHead } from "@/components/bits";
import { dueText } from "@/lib/case-rules";
import { areaOf, casesFor } from "@/lib/cases";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { contactOf } from "@/lib/phone";
import { staffPage } from "@/lib/staff";
import { mayOpen } from "@/lib/staff-rules";

export const metadata: Metadata = { title: "Cases" };

export default async function Page() {
  const me = await staffPage("CUSTOMERS", "HELPERS"), include = { user: true, messages: { orderBy: { createdAt: "asc" } }, owner: true } as const;
  const [open, answered, staff] = await Promise.all([
    db.supportCase.findMany({ where: { status: "OPEN", ...casesFor(me) }, include, orderBy: { dueAt: "asc" } }),
    db.supportCase.findMany({ where: { status: { not: "OPEN" }, ...casesFor(me) }, include, orderBy: { repliedAt: "desc" }, take: 15 }),
    db.user.findMany({ where: { role: "ADMIN" }, orderBy: { name: "asc" } }),
  ]);
  const now = new Date();
  const row = (c: (typeof open)[number]) => (
    <li key={c.id} className="card grid gap-4 p-5 md:grid-cols-2"><div><p className="flex flex-wrap items-center gap-2 font-semibold"><span className="font-mono">{c.number}</span> {c.topic} {c.status === "OPEN" ? <span className={`tag ${c.dueAt < now ? "tag-red" : "tag-clay"}`}>{c.dueAt < now ? "Late, was due" : "Due"} {dueText(c.dueAt)}</span> : <span className="tag tag-teal">{c.status === "CLOSED" ? "Settled" : "Answered"}</span>}</p>
      <p className="text-sm">{c.user.name}, {c.user.role === "COMPANION" ? "helper" : "customer"}, {contactOf(c.user)}{c.bookingId && mayOpen(me, "CUSTOMERS") && ". About a visit"}</p>
      <ul className="mt-3 space-y-2">{c.messages.map((m) => <li key={m.id} className={`rounded-[14px] p-3 ${m.fromDesk ? "bg-sage" : "bg-mist"}`}><p className="whitespace-pre-line">{m.text}</p><p className="text-sm text-muted">{m.byName}, {fmtDateTime(m.createdAt)}</p></li>)}</ul></div>
      <div><CaseOwner id={c.id} owner={c.ownerId} staff={staff.filter((s) => mayOpen(s, areaOf(c.user.role))).map((s) => ({ id: s.id, name: s.name }))} /><CaseReply id={c.id} label={`Answer ${c.user.name}`} submit="Send the answer" /></div></li>);
  return (
    <>
      <LiveRefresh />
      <PageHead title="Cases" sub="Questions and complaints, with the one due soonest first." />
      {open.length ? <ul className="space-y-4">{open.map(row)}</ul> : <Empty>Nobody is waiting for an answer.</Empty>}
      {answered.length > 0 && <details className="mt-8"><summary className="link cursor-pointer">Answered lately ({answered.length})</summary><ul className="mt-4 space-y-4">{answered.map(row)}</ul></details>}
    </>
  );
}
