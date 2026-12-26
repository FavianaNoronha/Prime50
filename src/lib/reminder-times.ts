// When the phone apps remind a member about medicines. No phone code here, so it can be unit tested.
import { BRAND } from "@/lib/catalog";
export type Slot = "MORNING" | "AFTERNOON" | "EVENING";
export const DAILY: Record<Slot, { id: number; hour: number; minute: number; word: string }> = {
  MORNING: { id: 5001, hour: 8, minute: 30, word: "morning" },
  AFTERNOON: { id: 5002, hour: 13, minute: 30, word: "afternoon" },
  EVENING: { id: 5003, hour: 20, minute: 0, word: "evening" },
};
export const slotsOf = (meds: { slot: Slot }[]) => (Object.keys(DAILY) as Slot[]).filter((s) => meds.some((m) => m.slot === s));
export const dailyReminders = (slots: Slot[]) =>
  slots.map((s) => ({ id: DAILY[s].id, title: BRAND, body: `Time for your ${DAILY[s].word} medicines.`, schedule: { on: { hour: DAILY[s].hour, minute: DAILY[s].minute }, allowWhileIdle: true } }));
