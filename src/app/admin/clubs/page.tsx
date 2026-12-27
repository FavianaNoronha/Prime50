import type { Metadata } from "next";
import { CloudRain } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { EventForm } from "@/components/ClubAdmin";
import { RegionFilter } from "@/components/RegionFilter";
import { Empty, PageHead } from "@/components/bits";
import { staffPage } from "@/lib/staff";
import { CITIES } from "@/lib/catalog";
import { db } from "@/lib/db";
import { TIERS } from "@/lib/dispatch-rules";
import { fmtDateTime, istClock, istDate } from "@/lib/format";
import { readRegion, regionCities } from "@/lib/region";

export const metadata: Metadata = { title: "Clubs" };

export default async function Page({ searchParams }: { searchParams: Promise<{ region?: string }> }) {
  await staffPage("CUSTOMERS");
  const region = readRegion((await searchParams).region);
  const [events, companions] = await Promise.all([
    db.communityEvent.findMany({ where: { city: { in: regionCities(region) }, eventDate: { gt: new Date() } }, orderBy: { eventDate: "asc" }, include: { host: { include: { user: true } }, rsvps: { include: { user: true }, orderBy: { createdAt: "asc" } } } }),
    db.companionProfile.findMany({ where: { isActive: true }, include: { user: true }, orderBy: { tier: "asc" } }),
  ]);
  const hosts = companions.map((c) => ({ id: c.id, label: `${c.user.name}, ${TIERS[c.tier].name.toLowerCase()}, ${CITIES[c.city].label}` }));
  return (
    <>
      <PageHead title="Clubs" sub="Club hosts lead these. When a place opens up, the first person waiting gets it and is told."><RegionFilter base="/admin/clubs" current={region} /></PageHead>
      {events.length ? <ul className="space-y-4">{events.map((e) => {
        const waiting = e.rsvps.filter((r) => r.status === "WAITLIST");
        return (
          <li key={e.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div><h2 className="display text-3xl">{e.title}</h2><p className="font-semibold">{fmtDateTime(e.eventDate)}</p><p>{e.location}, {CITIES[e.city].label}</p><p className="text-sm text-muted">Host: {e.host?.user.name ?? "none yet"}</p>{e.weatherNote && <p className="mt-1 text-sm font-semibold text-clay-deep">{e.weatherNote}</p>}</div>
              <div className="text-right"><p className="font-mono text-2xl font-semibold">{e.rsvpCount}{e.maxCapacity && ` / ${e.maxCapacity}`}</p><p className="text-sm text-muted">going{waiting.length > 0 && `, ${waiting.length} waiting`}</p></div>
            </div>
            {waiting.length > 0 && <p className="mt-2 text-sm">Waiting: {waiting.map((r, i) => `${i + 1}. ${r.user.name}`).join(", ")}</p>}
            {!e.cancellationReason && <div className="mt-4 flex flex-wrap gap-3"><ActionButton url={`/api/admin/events/${e.id}`} data={{ weather: "move" }} confirm={`Move ${e.title} by one week and tell everyone?`}><CloudRain size={18} aria-hidden /> Rain: move by a week</ActionButton><ActionButton url={`/api/admin/events/${e.id}`} data={{ weather: "cancel" }} confirm={`Cancel ${e.title} and tell everyone?`}>Rain: cancel</ActionButton></div>}
            {!e.cancellationReason && <details className="mt-3"><summary className="link cursor-pointer">Change details</summary><div className="mt-3"><EventForm submit="Save" hosts={hosts} v={{ ...e, date: istDate(e.eventDate), time: istClock(e.eventDate).toISOString().slice(11, 16) }} /></div></details>}
          </li>
        );
      })}</ul> : <Empty>No events are planned here.</Empty>}
      <details className="card mt-6 p-5"><summary className="link cursor-pointer">Add an event</summary><div className="mt-4"><EventForm submit="Add event" hosts={hosts} /></div></details>
    </>
  );
}
