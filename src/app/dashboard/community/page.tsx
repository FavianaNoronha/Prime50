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
  const events = await db.communityEvent.findMany({ where: { eventDate: { gt: new Date() } }, orderBy: { eventDate: "asc" }, include: { host: { include: { user: true } }, rsvps: { where: { userId: user.id } } } });
  const home = regionOf(parent.city);
  events.sort((a, b) => Number(regionOf(b.city) === home) - Number(regionOf(a.city) === home));
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 pb-28">
      <EasyBar user={user} parent={parent} />
      <PageHead title="The club" sub="Walks, coffee and good company. Free for every member." />
      {!events.length && <p>New dates are being planned.</p>}
      <ul className="space-y-4">
        {events.map((e) => {
          const mine = e.rsvps[0]?.status, full = e.maxCapacity !== null && e.rsvpCount >= e.maxCapacity;
          const off = !!e.cancellationReason;
          return (
            <li key={e.id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="max-w-xl"><p className="text-sm font-semibold text-teal">{REGIONS[regionOf(e.city)].label}{regionOf(e.city) === home && ", near you"}</p><h2 className="display text-3xl">{e.title}</h2><p className="mt-1 font-semibold">{fmtDayLong(e.eventDate)}, {fmtTime(e.eventDate)}</p><p className="text-ink-2">{e.location}</p>{e.host && <p className="text-sm text-muted">Your host is {e.host.user.name}</p>}{e.weatherNote && <p className="mt-2 font-semibold text-clay-deep">{e.weatherNote}</p>}{e.description && <p className="mt-2 text-ink-2">{e.description}</p>}</div>
              <div className="space-y-2">{!off && <ActionButton key={mine ?? "no"} url="/api/community" method="POST" data={{ eventId: e.id, going: !mine }} className={`btn ${mine ? "btn-quiet" : "btn-primary"}`}>{mine === "GOING" ? "Going. Tap to cancel" : mine ? "Waiting. Tap to leave the list" : full ? "Join the waiting list" : "I will come"}</ActionButton>}{mine === "WAITLIST" && <p className="max-w-56 text-sm">If a place opens up, it is yours and we message you.</p>}<p className="text-sm text-muted">{e.rsvpCount} going{e.maxCapacity !== null && !off && (full ? ", full" : `, ${e.maxCapacity - e.rsvpCount} ${e.maxCapacity - e.rsvpCount === 1 ? "place" : "places"} left`)}</p></div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
