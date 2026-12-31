// One ranking for dispatch, the booking page and the AI helper, so a family's wishes are never missed in one of them.
import type { City, CompanionMatchPref, CompanionTier, ServiceType } from "@prisma/client";
import { regionOf } from "./catalog";
import { tierCan } from "./dispatch-rules";
import { list } from "./format";

export interface Candidate { id: string; city: City; languages: string; rating: number; tier: CompanionTier; penaltyFlags: number }
/** Small differences in travel time should not outweigh a shared language, so minutes count in steps of ten. */
const STEP_MIN = 10, UNKNOWN_MIN = 45;
/** Visits each helper already has that day, and who gives us whole working days that still have room. */
export interface Day { visits: Map<string, number>; room: Set<string> }
const NO_DAY: Day = { visits: new Map(), room: new Set() };
export interface Pref { companionId: string; preference: CompanionMatchPref }

/** Best first: favourite, then the backup, then whoever has been with this member before, then no missed visits, shortest travel, a full-time helper whose day still has room, the lightest day, same city, shared languages and rating. Left out: anyone marked DO_NOT_MATCH, or whose tier may not do this service. */
export function rankCompanions<C extends Candidate>(member: { city: City; languages: string }, all: C[], prefs: Pref[], type: ServiceType = "OPD_ESCORT", visits: Map<string, number> = new Map(), minutes: Map<string, number> = new Map(), day: Day = NO_DAY) {
  const pref = new Map(prefs.map((p) => [p.companionId, p.preference]));
  const far = (id: string) => Math.floor((minutes.get(id) ?? UNKNOWN_MIN) / STEP_MIN);
  const speaks = list(member.languages);
  return all
    .filter((c) => regionOf(c.city) === regionOf(member.city) && pref.get(c.id) !== "DO_NOT_MATCH" && tierCan(c.tier, type))
    .map((c) => ({ c, favourite: pref.get(c.id) === "FAVORITE", backup: pref.get(c.id) === "BACKUP", shared: list(c.languages).filter((l) => speaks.includes(l)) }))
    .sort((x, y) =>
      Number(y.favourite) - Number(x.favourite) || Number(y.backup) - Number(x.backup) || (visits.get(y.c.id) ?? 0) - (visits.get(x.c.id) ?? 0) || x.c.penaltyFlags - y.c.penaltyFlags || far(x.c.id) - far(y.c.id) || Number(day.room.has(y.c.id)) - Number(day.room.has(x.c.id)) || (day.visits.get(x.c.id) ?? 0) - (day.visits.get(y.c.id) ?? 0) || Number(y.c.city === member.city) - Number(x.c.city === member.city)
      || y.shared.length - x.shared.length || y.c.rating - x.c.rating);
}
