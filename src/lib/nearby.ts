import "server-only";
import type { CompanionProfile, ParentProfile, ServiceType, SosAlert } from "@prisma/client";
import { db } from "./db";
import { regionOf } from "./catalog";
import { checked, hospitalsNear } from "./hospitals";
import { comingLeave, worksAt } from "./helper";
import { rankCompanions, type Pref } from "./match";
import { istDayStart } from "./format";
import { fullDay } from "./pay-rules";
import { payRules } from "./pay";
import { sameName } from "./names";
import { contactOf } from "./phone";
import { trips, type Trip } from "./travel";
import { policeOk } from "./work-rules";
import { km, pointOf, type Point } from "./zones";

/** Traffic now says nothing about a visit tomorrow, so live times are used only this close to it. */
const SOON_MS = 2 * 3600_000;
const LIVE_FOR = 5;
export const baseOf = (c: Pick<CompanionProfile, "baseLat" | "baseLng">) => pointOf({ lat: c.baseLat, lng: c.baseLng });

/** The one order for sending helpers: the family's own choices first, then travel time from where each person starts. */
export async function rankForVisit<C extends CompanionProfile>(b: { serviceType: ServiceType; scheduledAt: Date; parent: ParentProfile }, all: C[], prefs: Pref[], visits: Map<string, number>, now = new Date()) {
  const home = pointOf(b.parent), able = all.filter((c) => policeOk(c, b.scheduledAt)), times = new Map<string, Trip>();
  const [rules, theirs] = await Promise.all([payRules(), db.booking.groupBy({ by: ["companionId"], where: { companionId: { in: able.map((c) => c.id) }, status: { in: ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS", "COMPLETED", "REPORT_SENT"] }, scheduledAt: { gte: istDayStart(0, b.scheduledAt), lt: istDayStart(1, b.scheduledAt) } }, _count: true })]);
  const busy = new Map(theirs.map((t) => [t.companionId!, t._count])), day = { visits: busy, room: new Set(able.filter((c) => fullDay(rules, c) && (busy.get(c.id) ?? 0) < rules.dayVisits).map((c) => c.id)) };
  const measure = async (list: C[], live: boolean) => {
    const from = list.filter((c) => baseOf(c));
    if (!home || !from.length) return;
    (await trips(from.map((c) => baseOf(c)!), [home], { live })).forEach(([t], i) => times.set(from[i].id, t));
  };
  const rank = () => rankCompanions(b.parent, able, prefs, b.serviceType, visits, new Map([...times].map(([k, t]) => [k, t.min])), day);
  await measure(able.filter((c) => regionOf(c.city) === regionOf(b.parent.city)), false);
  let order = rank();
  if (b.scheduledAt.getTime() - now.getTime() < SOON_MS) { await measure(order.slice(0, LIVE_FOR).map((x) => x.c), true); order = rank(); }
  return order.map((x) => ({ ...x, trip: times.get(x.c.id) ?? null, full: (busy.get(x.c.id) ?? 0) >= rules.dayVisits }));
}

const FRESH_MS = 10 * 60_000, NEAR_KM = 5, TOP = 3;
/** Where the member is, best guess first, and in words how we know. */
async function whereIs(a: SosAlert & { parent: ParentProfile }): Promise<{ at: Point; how: string } | null> {
  const phone = pointOf(a), home = pointOf(a.parent);
  if (phone && (a.accuracy ?? 0) <= 500) return { at: phone, how: "From their phone when they pressed" };
  const visit = await db.booking.findFirst({ where: { parentId: a.parentId, status: "IN_PROGRESS", liveAt: { gt: new Date(Date.now() - FRESH_MS) } } });
  // Only when the member agreed to be shown on the map during visits.
  if (visit && a.parent.liveLocationAt && visit.liveLat !== null && visit.liveLng !== null) return { at: { lat: visit.liveLat, lng: visit.liveLng }, how: "From the companion who is with them" };
  return home ? { at: home, how: "Home pin. They may be somewhere else" } : phone ? { at: phone, how: `From their phone, but only within about ${Math.round((a.accuracy ?? 0) / 100) * 100} m` } : null;
}

/** Everything the desk needs beside an open SOS: the pin, three hospitals and three helpers, by driving time. */
export async function sosHelp(a: SosAlert & { parent: ParentProfile }) {
  const place = await whereIs(a);
  if (!place) return null;
  const { at } = place, region = regionOf(a.parent.city), now = new Date();
  const [hospitals, helpers, never] = await Promise.all([
    hospitalsNear(a.parent.city),
    db.companionProfile.findMany({ where: { isActive: true, aadhaarVerified: true, policeVerified: true, takingJobs: true }, include: { user: true, ...comingLeave(), bookings: { where: { status: { in: ["EN_ROUTE", "IN_PROGRESS"] } } } } }),
    db.companionPreference.findMany({ where: { parentId: a.parentId, preference: "DO_NOT_MATCH" } }),
  ]);
  const by = <T extends { at: Point }>(l: T[]) => l.sort((x, y) => km(x.at, at) - km(y.at, at));
  const placed = by(hospitals.flatMap((h) => { const p = pointOf(h); return p ? [{ h, at: p }] : []; }));
  // Inside 5 km when there are enough, or else the nearest few.
  const inside = placed.filter((x) => km(x.at, at) <= NEAR_KM), wards = inside.length >= TOP ? inside.slice(0, 10) : placed.slice(0, TOP);
  const people = by(helpers.filter((c) => regionOf(c.city) === region && policeOk(c) && !never.some((n) => n.companionId === c.id) && worksAt(c, c.leave, { scheduledAt: now, durationMin: 30 })).flatMap((c) => {
    const live = c.bookings.find((b) => b.liveAt && now.getTime() - b.liveAt.getTime() < FRESH_MS), here = live ? pointOf({ lat: live.liveLat, lng: live.liveLng }) : null, p = here ?? baseOf(c);
    return p ? [{ c, at: p, now: !!here, busy: c.bookings.find((b) => b.parentId !== a.parentId) ? true : false }] : [];
  })).slice(0, 10);
  const mine = a.parent.preferredHospital, own = mine ? placed.find((x) => sameName(x.h.name, mine)) : undefined;
  const [out, back, [[ownTrip]]] = await Promise.all([trips([at], wards.map((w) => w.at), { urgent: true }), trips(people.map((p) => p.at), [at], { urgent: true }), own ? trips([at], [own.at], { urgent: true }) : [[null]]]);
  return {
    ...place, region,
    // The hospital the family chose, only when it is on our list by its exact name and has a place on the map.
    own: own && ownTrip ? { id: own.h.id, at: own.at, trip: ownTrip, erPhone: checked(own.h) ? own.h.erPhone : null, ambulancePhone: checked(own.h) ? own.h.ambulancePhone : null } : null,
    // Hospitals our desk has rung come first, then the quickest to reach.
    hospitals: wards.map((w, i) => ({ id: w.h.id, name: w.h.name, address: w.h.address, at: w.at, trip: out[0][i], confirmed: checked(w.h), confirmedAt: w.h.confirmedAt, erPhone: checked(w.h) ? w.h.erPhone : null, ambulancePhone: checked(w.h) ? w.h.ambulancePhone : null, icu: checked(w.h) ? w.h.hasIcu : null, cath: checked(w.h) ? w.h.hasCathLab : null }))
      .sort((x, y) => Number(y.confirmed) - Number(x.confirmed) || x.trip.min - y.trip.min).slice(0, TOP),
    helpers: people.map((p, i) => ({ id: p.c.id, name: p.c.user.name, phone: contactOf(p.c.user), at: p.at, now: p.now, busy: p.busy, trip: back[i][0] })).sort((x, y) => Number(x.busy) - Number(y.busy) || x.trip.min - y.trip.min).slice(0, TOP),
  };
}
export type SosHelp = NonNullable<Awaited<ReturnType<typeof sosHelp>>>;
