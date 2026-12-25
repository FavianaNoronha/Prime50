// Who may join, and what their card number looks like. Pure, so it can be unit tested.
import type { City } from "@prisma/client";
import { MIN_AGE } from "./catalog";
import { ageOn } from "./format";

/** Accepts an age ("62", 62) or a date of birth ("1964-02-10"). */
export function checkEligibility(ageOrDob: string | number, now = new Date()) {
  const raw = String(ageOrDob).trim();
  const dob = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(raw) : null;
  const age = dob ? ageOn(dob, now) : /^\d{1,3}$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isFinite(age) || age < 0 || age > 115) return null;
  return { age, eligible: age >= MIN_AGE, yearsToGo: Math.max(0, MIN_AGE - age) };
}

const PREFIX: Record<string, string> = { GOA: "GOA", MANGALORE: "MNG", UDUPI: "UDP", HYDERABAD: "HYD" };
export const cardNumber = (city: City, number: number) => `P50-${PREFIX[city.split("_")[0]]}-${number}`;
