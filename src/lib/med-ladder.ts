// When an unticked medicine is followed up, in minutes after midnight IST. No database access, so it can be unit tested.
import type { MedSlot } from "@prisma/client";

export const MED_LADDER: Record<MedSlot, { remind: number; tell: number }> = {
  MORNING: { remind: 10 * 60 + 30, tell: 11 * 60 + 30 },
  AFTERNOON: { remind: 15 * 60, tell: 16 * 60 },
  EVENING: { remind: 21 * 60, tell: 22 * 60 },
};
/** A step this late is left out, so a server that slept does not send old news. */
export const TOO_LATE = 90;

/** The step that is due for one part of the day: first a reminder to the member, an hour later a note to the family. */
export function medStep(minutes: number, slot: MedSlot, done: string[]): "MEMBER" | "FAMILY" | null {
  const { remind, tell } = MED_LADDER[slot];
  if (minutes >= tell) return minutes < tell + TOO_LATE && !done.includes("FAMILY") ? "FAMILY" : null;
  return minutes >= remind && !done.includes("MEMBER") ? "MEMBER" : null;
}
