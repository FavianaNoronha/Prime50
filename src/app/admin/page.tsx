import type { Metadata } from "next";
import Link from "next/link";
import type { PayerSegment } from "@prisma/client";
import { LiveRefresh } from "@/components/LiveRefresh";
import { RegionFilter } from "@/components/RegionFilter";
import { PageHead } from "@/components/bits";
import { staffPage } from "@/lib/staff";
import { SEGMENTS } from "@/lib/catalog";
import { missedChai } from "@/lib/chai";
import { db } from "@/lib/db";
import { fmtDate, istDayStart, money } from "@/lib/format";
import { readRegion, regionCities } from "@/lib/region";

export const metadata: Metadata = { title: "Overview" };

export default async function Page({ searchParams }: { searchParams: Promise<{ region?: string }> }) {
  await staffPage();
  const region = readRegion((await searchParams).region);
  const inCity = { city: { in: regionCities(region) } };
  const [members, subs, today, pending, sos, scams, inquiries, chai, quality, care, messages, cases, lateCases, papers] = await Promise.all([
    db.parentProfile.findMany({ where: inCity, include: { payer: { select: { payerSegment: true, corporateAccountId: true } } } }),
    db.subscription.findMany({ where: { status: "ACTIVE", renewsAt: { gt: new Date() }, planTier: { not: "RECOVERY_30" }, payer: { paidParents: { some: inCity } } } }),
    db.booking.count({ where: { parent: inCity, status: { in: ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS"] }, scheduledAt: { gte: istDayStart(), lt: istDayStart(1) } } }),
    db.booking.count({ where: { parent: inCity, status: "PENDING" } }),
    db.sosAlert.count({ where: { parent: inCity, status: "OPEN" } }),
    db.scamCheckRequest.count({ where: { parent: inCity, status: "OPEN" } }),
    db.partnerInquiry.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    missedChai(regionCities(region)),
    db.visitReview.count({ where: { parent: inCity, requiresOpsFollowUp: true, opsResolvedAt: null } }),
    db.careMessage.count({ where: { parent: inCity, fromTeam: false, readAt: null } }),
    db.enquiry.count({ where: { answeredAt: null } }),
    db.supportCase.count({ where: { status: "OPEN" } }), db.supportCase.count({ where: { status: "OPEN", dueAt: { lt: new Date() } } }), db.helperPaper.count({ where: { status: "WAITING" } }),
  ]);
  const mrr = (c: string) => subs.filter((s) => s.currency === c).reduce((n, s) => n + s.amount, 0);
  const seg = (Object.keys(SEGMENTS) as PayerSegment[]).map((k) => ({ k, n: members.filter((m) => (m.payer.corporateAccountId ? "CORPORATE_B2B" : m.payer.payerSegment) === k).length }));
  const max = Math.max(1, ...seg.map((s) => s.n));
  const kpis: [string, string, string, boolean?][] = [
    ["Open SOS", String(sos), "/admin/alerts", sos > 0],
    ["Scam call-backs", String(scams), "/admin/alerts"],
    ["Missed chai check-ins", String(chai.length), "/admin/alerts#chai"],
    ["Cases to answer", String(cases), "/admin/cases", lateCases > 0],
    ["New helper papers", String(papers), "/admin/companions"],
    ["Reviews to follow up", String(quality), "/admin/quality"],
    ["Care messages to answer", String(care), "/admin/care"],
    ["Website messages to answer", String(messages), "/admin/messages"],
    ["Waiting for a companion", String(pending), "/admin/dispatch"],
    ["Active visits today", String(today), "/admin/dispatch"],
    ["Members", String(members.length), "/admin"],
    ["Monthly plans", `${money(mrr("INR"), "INR")} + ${money(mrr("USD"), "USD")}`, "/admin"],
  ];
  return (
    <>
      <LiveRefresh />
      <PageHead title="Overview"><RegionFilter base="/admin" current={region} /></PageHead>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map(([l, v, href, hot]) => <Link key={l} href={href} className={`rounded-[14px] p-4 ${hot ? "bg-sos text-white" : "card hover:bg-sage"}`}><p className={`text-sm ${hot ? "" : "text-muted"}`}>{l}</p><p className="mt-1 text-2xl font-semibold sm:text-3xl">{v}</p></Link>)}
      </div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <section className="card p-5"><h2 className="mb-4 font-semibold">Members by who pays</h2>
          <ul className="space-y-3">{seg.map((s) => <li key={s.k}><div className="flex justify-between text-sm"><span>{SEGMENTS[s.k]}</span><span className="font-mono">{s.n}</span></div><div className="mt-1 h-2.5 rounded-r bg-mist"><div className="h-full rounded-r bg-teal" style={{ width: `${(s.n / max) * 100}%` }} /></div></li>)}</ul>
        </section>
        <section className="card p-5"><h2 className="mb-3 font-semibold">Partner enquiries</h2>
          {inquiries.length ? <ul className="divide-y divide-line">{inquiries.map((i) => <li key={i.id} className="py-3"><p className="font-semibold">{i.organisation} <span className="tag">{i.kind === "HOSPITAL" ? "Hospital" : "Employer"}</span></p><p className="text-sm">{i.contactName}, {i.email}</p>{i.message && <p className="text-sm text-muted">{i.message}</p>}<p className="text-sm text-muted">{fmtDate(i.createdAt)}</p></li>)}</ul> : <p className="text-muted">Notes sent from the home page appear here.</p>}
        </section>
      </div>
    </>
  );
}
