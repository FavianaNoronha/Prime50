// Who can do which visit, and when. No database access, so it can be unit tested and used on screens.
import type { CompanionTier, ServiceType } from "@prisma/client";
import { service } from "./catalog";

const MIN = 60_000;
/** Travel time kept free on both sides of every visit. */
export const TRAVEL_BUFFER_MIN = 60;

export const TIERS: Record<CompanionTier, { name: string; check: string; does: string }> = {
  CLUB_HOST: { name: "Club host", check: "First Aid and CPR", does: "Walks, coffee clubs, digital safety visits and errands. No nurse needed." },
  CARE_COMPANION: { name: "Care companion", check: "Nursing or allied-health training", does: "Doctor visits, home tests, pill boxes and hospital trips." },
  LICENSED_NURSE: { name: "Licensed nurse or physiotherapist", check: "Registration", does: "Home nursing, wound care, physiotherapy and dementia care." },
};
export const TIER_KEYS = Object.keys(TIERS) as [CompanionTier, ...CompanionTier[]];

/** A higher tier can also cover a lower one, so a nurse may go on a walk but a club host may not go to a ward. */
export const tierCan = (tier: CompanionTier, type: ServiceType) => TIER_KEYS.indexOf(tier) >= TIER_KEYS.indexOf(service(type).tier);

export interface Slot { scheduledAt: Date; durationMin: number }
/** True when two visits overlap once travel time is added. */
export function tooClose(a: Slot, b: Slot, bufferMin = TRAVEL_BUFFER_MIN) {
  const end = (s: Slot) => s.scheduledAt.getTime() + s.durationMin * MIN;
  return a.scheduledAt.getTime() < end(b) + bufferMin * MIN && b.scheduledAt.getTime() < end(a) + bufferMin * MIN;
}
