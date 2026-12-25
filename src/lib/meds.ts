import type { Medication } from "@prisma/client";
import { istDate } from "./format";

export const REFILL_AT = 7;

/** takenToday only counts if it was ticked on today's IST date. */
export const isTaken = (m: Pick<Medication, "takenToday" | "takenOn">) => m.takenToday && m.takenOn === istDate();

/** Supply counts down by calendar days since it was last recorded. */
export const daysLeft = (m: Pick<Medication, "daysSupplyLeft" | "supplyAsOf">) =>
  Math.max(0, m.daysSupplyLeft - Math.floor((Date.now() - new Date(m.supplyAsOf).getTime()) / 86400_000));

export interface MedView {
  id: string;
  name: string;
  dosage: string;
  instructions: string | null;
  slot: "MORNING" | "AFTERNOON" | "EVENING";
  taken: boolean;
  daysLeft: number;
  changed: boolean;
  changeNote: string | null;
}
export const toMedView = (m: Medication): MedView => ({
  id: m.id, name: m.name, dosage: m.dosage, instructions: m.instructions, slot: m.scheduleSlot,
  taken: isTaken(m), daysLeft: daysLeft(m), changed: m.isRecentlyChanged, changeNote: m.changeNote,
});
