import type { Metadata } from "next";
import Link from "next/link";
import { JobOffers, JobSwitch } from "@/components/JobOffers";
import { LiveRefresh } from "@/components/LiveRefresh";
import { Empty, PageHead, StatusTag } from "@/components/bits";
import { service } from "@/lib/catalog";
import { companionContext } from "@/lib/companion";
import { openOffers, runOffers } from "@/lib/offers";
import { db } from "@/lib/db";
import { firstName, fmtDateTime, istDate, istDayStart } from "@/lib/format";
import { MonthStrip } from "@/components/Pay";
import { monthSheet, payRules } from "@/lib/pay";
import { asLevel, monthOf } from "@/lib/pay-rules";
import { redirect } from "next/navigation";
import { stillApplying } from "@/lib/helper";
import { contactOf } from "@/lib/phone";

export const metadata: Metadata = { title: "My visits" };

export default async function Page() {
  const { user, profile } = await companionContext();
  if (stillApplying(profile)) redirect("/companion/start");
  if (profile.isActive) await runOffers();
  const news = await db.notificationLog.findMany({ where: { recipient: contactOf(user), createdAt: { gt: new Date(Date.now() - 7 * 86400_000) } }, orderBy: { createdAt: "desc" }, take: 5 });
  const offers = await openOffers(profile.id);
  const all = await db.booking.findMany({ where: { companionId: profile.id, status: { in: ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS", "COMPLETED"] } }, include: { parent: true }, orderBy: { scheduledAt: "asc" } });
  const today = istDate(), month = monthOf(today), rules = await payRules();
  const doneToday = await db.booking.count({ where: { companionId: profile.id, status: "REPORT_SENT", scheduledAt: { gte: istDayStart(), lt: istDayStart(1) } } });
  const tomorrow = istDayStart(1);
  const now = all.filter((b) => b.status !== "ASSIGNED" || b.scheduledAt < tomorrow);
  const later = all.filter((b) => !now.includes(b));
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <LiveRefresh seconds={6} />
      <PageHead title={`Hello, ${firstName(user.name)}`} />
      {!profile.isActive && <p className="mb-6 rounded-lg bg-clay-soft p-4">Your checks are not finished yet. Visits appear here once they are.</p>}
      {profile.isActive && <MonthStrip sheet={await monthSheet(profile.id, month, rules)} level={asLevel(profile.payLevel)} today={all.filter((b) => istDate(b.scheduledAt) === today).length + doneToday} target={rules.dayVisits} />}
      {profile.isActive && <JobSwitch on={profile.takingJobs} />}
      {profile.isActive && profile.takingJobs && <section className="mb-8" aria-label="New job requests"><h2 className="mb-3 font-semibold text-muted">New job requests</h2>{offers.length ? <JobOffers offers={offers} /> : <Empty>No requests right now. Saying no to one never counts against you.</Empty>}</section>}
      {([["Today", now], ["Coming up", later]] as const).map(([title, list]) => (
        <section key={title} className="mb-8">
          <h2 className="mb-3 font-semibold text-muted">{title}</h2>
          {list.length ? <ul className="space-y-3">{list.map((b) => (
            <li key={b.id}><Link href={`/companion/visit/${b.id}`} className={`card block p-5 hover:bg-sage ${title === "Today" ? "!border-2 !border-teal" : ""}`}><div className="flex flex-wrap items-start justify-between gap-2"><p className="text-lg font-semibold">{b.parent.fullName}, {b.parent.age}</p>{b.status === "COMPLETED" ? <span className="tag tag-clay">Report needed</span> : <StatusTag status={b.status} />}</div><p>{fmtDateTime(b.scheduledAt)}</p><p>{service(b.serviceType).name}, {b.hospitalOrLocation}</p><p className="mt-1 text-sm text-muted">{b.parent.address}. Speaks {b.parent.languages}</p></Link></li>
          ))}</ul> : <Empty>{title === "Today" ? "No visits today." : "Nothing else is booked yet."}</Empty>}
        </section>
      ))}
      {news.length > 0 && <section><h2 className="mb-3 font-semibold text-muted">Messages from our desk</h2><ul className="card divide-y divide-line px-4">{news.map((n) => <li key={n.id} className="py-3"><p>{n.body}</p><p className="text-sm text-muted">{fmtDateTime(n.createdAt)}</p></li>)}</ul></section>}
    </div>
  );
}
