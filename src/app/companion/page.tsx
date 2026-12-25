import type { Metadata } from "next";
import Link from "next/link";
import { LiveRefresh } from "@/components/LiveRefresh";
import { Empty, PageHead, StatusTag } from "@/components/bits";
import { service } from "@/lib/catalog";
import { companionContext } from "@/lib/companion";
import { db } from "@/lib/db";
import { firstName, fmtDateTime, istDayStart } from "@/lib/format";

export const metadata: Metadata = { title: "My visits" };

export default async function Page() {
  const { user, profile } = await companionContext();
  const all = await db.booking.findMany({ where: { companionId: profile.id, status: { in: ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS", "COMPLETED"] } }, include: { parent: true }, orderBy: { scheduledAt: "asc" } });
  const tomorrow = istDayStart(1);
  const now = all.filter((b) => b.status !== "ASSIGNED" || b.scheduledAt < tomorrow);
  const later = all.filter((b) => !now.includes(b));
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <LiveRefresh seconds={15} />
      <PageHead title={`Hello, ${firstName(user.name)}`} />
      {!profile.isActive && <p className="mb-6 rounded-lg bg-clay-soft p-4">Your checks are not finished yet. Visits appear here once they are.</p>}
      {([["Today", now], ["Coming up", later]] as const).map(([title, list]) => (
        <section key={title} className="mb-8">
          <h2 className="mb-3 font-semibold text-muted">{title}</h2>
          {list.length ? <ul className="space-y-3">{list.map((b) => (
            <li key={b.id}><Link href={`/companion/visit/${b.id}`} className="card block p-4 hover:bg-mist"><div className="flex flex-wrap items-start justify-between gap-2"><p className="text-lg font-semibold">{b.parent.fullName}, {b.parent.age}</p>{b.status === "COMPLETED" ? <span className="tag tag-clay">Report needed</span> : <StatusTag status={b.status} />}</div><p>{fmtDateTime(b.scheduledAt)}</p><p>{service(b.serviceType).name}, {b.hospitalOrLocation}</p><p className="mt-1 text-sm text-muted">{b.parent.address}. Speaks {b.parent.languages}</p></Link></li>
          ))}</ul> : <Empty>{title === "Today" ? "No visits today." : "Nothing else is booked yet."}</Empty>}
        </section>
      ))}
    </div>
  );
}
