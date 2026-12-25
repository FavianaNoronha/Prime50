import type { Metadata } from "next";
import Link from "next/link";
import { EasyBar } from "@/components/MemberShell";
import { Empty, PageHead, StatusTag } from "@/components/bits";
import { service } from "@/lib/catalog";
import { db } from "@/lib/db";
import { firstName, fmtDateTime } from "@/lib/format";
import { withParent } from "@/lib/member";

export const metadata: Metadata = { title: "Visits" };

export default async function Page() {
  const { user, parents, parent } = await withParent();
  const rows = await db.booking.findMany({ where: { parentId: { in: parents.map((p) => p.id) } }, include: { parent: true, companion: { include: { user: true } } }, orderBy: { scheduledAt: "desc" } });
  const done = ["COMPLETED", "REPORT_SENT", "CANCELLED"];
  const groups = [["Coming up", rows.filter((b) => !done.includes(b.status)).reverse()], ["Past", rows.filter((b) => done.includes(b.status))]] as const;
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 pb-28">
      <EasyBar user={user} parent={parent} />
      <PageHead title="Visits"><Link href="/dashboard/book" className="btn btn-primary">Book a visit</Link></PageHead>
      {groups.map(([title, list]) => (
        <section key={title} className="mb-8">
          <h2 className="mb-3 font-semibold text-muted">{title}</h2>
          {list.length ? (
            <ul className="card divide-y divide-line overflow-hidden">
              {list.map((b) => (
                <li key={b.id}><Link href={`/dashboard/visits/${b.id}`} className="flex flex-wrap items-start justify-between gap-3 p-4 hover:bg-mist"><div><p className="font-semibold">{service(b.serviceType).name} for {firstName(b.parent.fullName)}</p><p className="text-sm text-ink-2">{fmtDateTime(b.scheduledAt)}, {b.hospitalOrLocation}</p>{b.companion && <p className="text-sm text-muted">{b.companion.user.name}</p>}</div><StatusTag status={b.status} /></Link></li>
              ))}
            </ul>
          ) : <Empty>{title === "Past" ? "Finished visits and their reports will be listed here." : "Nothing is booked right now."}</Empty>}
        </section>
      ))}
    </div>
  );
}
