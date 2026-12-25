// One ranking for dispatch, the booking page and the AI helper, so a family's wishes are never missed in one of them.
import type { City, CompanionMatchPref } from "@prisma/client";
import { regionOf } from "./catalog";
import { list } from "./format";

export interface Candidate { id: string; city: City; languages: string; rating: number }
export interface Pref { companionId: string; preference: CompanionMatchPref }

/** Best first: favourite, then same city, shared languages and rating. Anyone marked DO_NOT_MATCH is left out. */
export function rankCompanions<C extends Candidate>(member: { city: City; languages: string }, all: C[], prefs: Pref[]) {
  const pref = new Map(prefs.map((p) => [p.companionId, p.preference]));
  const speaks = list(member.languages);
  return all
    .filter((c) => regionOf(c.city) === regionOf(member.city) && pref.get(c.id) !== "DO_NOT_MATCH")
    .map((c) => ({ c, favourite: pref.get(c.id) === "FAVORITE", shared: list(c.languages).filter((l) => speaks.includes(l)) }))
    .sort((x, y) =>
      Number(y.favourite) - Number(x.favourite) || Number(y.c.city === member.city) - Number(x.c.city === member.city)
      || y.shared.length - x.shared.length || y.c.rating - x.c.rating);
}
