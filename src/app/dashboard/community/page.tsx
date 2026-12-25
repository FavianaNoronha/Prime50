import type { Metadata } from "next";
import { ActionButton } from "@/components/ActionButton";
import { EasyBar } from "@/components/MemberShell";
import { PageHead } from "@/components/bits";
import { REGIONS, regionOf } from "@/lib/catalog";
import { db } from "@/lib/db";
import { fmtDayLong, fmtTime } from "@/lib/format";
import { withParent } from "@/lib/member";

export const metadata: Metadata = { title: "Club" };

export default async function Page() {
  const { user, parent } = await withParent();
  const events = await db.communityEvent.findMany({ where: { eventDate: { gt: new Date() } }, orderBy: { eventDate: "asc" }, include: { rsvps: { where: { userId: user.id } } } });
  const home = regionOf(parent.city);
  events.sort((a, b) => Number(regionOf(b.city) === home) - Number(regionOf(a.city) === home));
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 pb-28">
      <EasyBar user={user} parent={parent} />
      <PageHead title="The club" sub="Walks, coffee and good company. Free for every member." />
      {!events.length && <p>New dates are being planned.</p>}
      <ul className="space-y-4">
        {events.map((e) => {
          const going = e.rsvps.length > 0;
          return (
            <li key={e.id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="max-w-xl"><p className="text-sm font-semibold text-teal">{REGIONS[regionOf(e.city)].label}{regionOf(e.city) === home && ", near you"}</p><h2 className="display text-3xl">{e.title}</h2><p className="mt-1 font-semibold">{fmtDayLong(e.eventDate)}, {fmtTime(e.eventDate)}</p><p className="text-ink-2">{e.location}</p>{e.description && <p className="mt-2 text-ink-2">{e.description}</p>}</div>
              <div className="space-y-2"><ActionButton key={String(going)} url="/api/community" method="POST" data={{ eventId: e.id, going: !going }} className={`btn ${going ? "btn-quiet" : "btn-primary"}`}>{going ? "Going. Tap to cancel" : "I will come"}</ActionButton><p className="text-sm text-muted">{e.rsvpCount} going</p></div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
