// The parts of the app that can be switched off, so a pilot starts small. No database access: menus and tests use it too.
// Nothing is deleted when a part is off. Its records stay, and it comes back as it was.
// The SOS button, the daily check-in, visits and complaints are not on this list, because they must never be off.
import type { ServiceType } from "@prisma/client";

export const EXTRAS = {
  yaadein: { name: "Yaadein voice postcards", what: "Recording memories, and replies from the family." },
  radio: { name: "Morning radio and button sounds", what: "The read-out bulletin around the daily check-in. The check-in itself always stays." },
  gazette: { name: "Sunday Fridge Gazette", what: "The printed page for the fridge." },
  clubs: { name: "Clubs and meetups", what: "Events that members and families sign up for." },
  assistant: { name: "AI assistant for families and members", what: "The chat and voice assistant after sign-in. The guide on the public website stays." },
  voice_wellness: { name: "Voice Wellness", what: "Comparing how fast someone speaks over time. Nothing is measured while it is off." },
  scam_shield: { name: "Scam Shield", what: "Checking a suspicious message, with a call back from our team." },
  benefits: { name: "Government benefits", what: "The page about health cards, pensions and helplines." },
  whatsapp: { name: "WhatsApp page", what: "Connecting new phones. Phones already connected still get their messages." },
} as const;
export type ExtraKey = keyof typeof EXTRAS;

/** Kinds of visit we do not offer until someone is ready to do them. */
export const OPTIONAL_SERVICES = ["DIAGNOSTICS_PHARMACY", "EMERGENCY_SUPPORT", "CYBER_SCAM_SHIELD", "HOME_ATTENDANT", "HOME_NURSING_PHYSIO"] as const satisfies readonly ServiceType[];
export type FeatureKey = ExtraKey | (typeof OPTIONAL_SERVICES)[number];
export const FEATURE_KEYS: FeatureKey[] = [...(Object.keys(EXTRAS) as ExtraKey[]), ...OPTIONAL_SERVICES];
export type Switches = Record<FeatureKey, boolean>;

export const ALL_AREAS = "ALL";
export interface SwitchRow { key: string; area: string; on: boolean }
/** A row for the area wins, then a row for everywhere, then the default. */
export function decide(rows: SwitchRow[], area: string | null, fallback = false): Switches {
  const at = (key: string, a: string | null) => rows.find((r) => r.key === key && r.area === a)?.on;
  return Object.fromEntries(FEATURE_KEYS.map((k) => [k, (area ? at(k, area) : undefined) ?? at(k, ALL_AREAS) ?? fallback])) as Switches;
}
export const offered = (on: Switches, type: ServiceType) => on[type as FeatureKey] ?? true;
