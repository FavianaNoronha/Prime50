// How helpers earn. No database access, so it can be unit tested and used on screens.
// Helpers see rupees for each visit, not a percentage. Every number here is a setting our desk can change.
import type { ServiceType } from "@prisma/client";
import { z } from "zod";
import { PLANS, SERVICES, service } from "./catalog";
import { istClock } from "./format";

export const LEVEL_KEYS = ["STANDARD", "SILVER", "GOLD", "PLATINUM"] as const;
export type LevelKey = (typeof LEVEL_KEYS)[number];
export const LEVEL_NAME: Record<LevelKey, string> = { STANDARD: "Standard", SILVER: "Silver", GOLD: "Gold", PLATINUM: "Platinum" };
export const asLevel = (s: string | null | undefined): LevelKey => LEVEL_KEYS.find((k) => k === s) ?? "STANDARD";

const num = z.number("please enter a number"), whole = (min: number, max: number) => num.int("please use whole numbers").min(min).max(max);
const level = z.object({ pay: whole(0, 5000), visits: whole(0, 5000), rating: num.min(0).max(5), onTime: whole(0, 100), families: whole(0, 100), months: whole(0, 24) });
export type Level = z.infer<typeof level>;
const slot = z.object({ from: whole(0, 1410), to: whole(30, 1440) });
export const rulesSchema = z.object({
  levels: z.object({ STANDARD: level, SILVER: level, GOLD: level, PLATINUM: level }),
  travelInr: whole(0, 2000), assessmentInr: whole(0, 5000), emergencyInr: whole(0, 5000),
  halfHourInr: whole(0, 2000), familyHalfHourInr: whole(0, 5000),
  lateCancelInr: whole(0, 5000), lateCancelHours: whole(0, 72),
  loyaltyInr: whole(0, 10000), loyaltyMonths: whole(1, 12),
  slots: z.array(slot).min(1).max(6), workDays: z.array(whole(0, 6)).min(1, "please choose at least one day"), dayVisits: whole(1, 8), gapMin: whole(0, 180), graceMin: whole(0, 60),
  guaranteeInr: whole(0, 100000), paidLeaveDays: whole(0, 10), leaveDayInr: whole(0, 5000), noticeDays: whole(0, 30),
  cycle: z.enum(["MONTHLY", "WEEKLY"]), questionsBy: whole(1, 28), payBy: whole(1, 28), advanceDay: whole(1, 28), advancePct: whole(0, 80), gigPct: num.min(0).max(10),
}).superRefine((r, ctx) => {
  const bad = (message: string) => ctx.addIssue({ code: "custom", message }), l = LEVEL_KEYS.map((k) => r.levels[k]);
  if (l[0].visits || l[0].rating || l[0].onTime || l[0].families) bad("everyone starts at Standard, so it cannot ask for anything");
  for (let i = 1; i < l.length; i++) {
    if (l[i].pay < l[i - 1].pay) bad("a higher level must not pay less");
    if ((["visits", "rating", "onTime", "families", "months"] as const).some((k) => l[i][k] < l[i - 1][k])) bad("a higher level must not be easier to reach");
  }
  if (r.slots.some((s, i) => s.to - s.from < 30 || (i > 0 && s.from < r.slots[i - 1].to))) bad("the slots must be in order and must not overlap");
  if (r.payBy < r.questionsBy) bad("the pay day must not be before the last day for questions");
});
export type PayRules = z.infer<typeof rulesSchema>;

/** Starting numbers from the pay analysis of 31 December 2026. They are suggestions until the owner saves them. */
export const START_RULES: PayRules = {
  levels: {
    STANDARD: { pay: 450, visits: 0, rating: 0, onTime: 0, families: 0, months: 0 },
    SILVER: { pay: 475, visits: 50, rating: 4.6, onTime: 95, families: 0, months: 0 },
    GOLD: { pay: 500, visits: 150, rating: 4.7, onTime: 97, families: 3, months: 3 },
    PLATINUM: { pay: 550, visits: 400, rating: 4.8, onTime: 97, families: 6, months: 6 },
  },
  travelInr: 60, assessmentInr: 500, emergencyInr: 600, halfHourInr: 125, familyHalfHourInr: 250, lateCancelInr: 225, lateCancelHours: 12, loyaltyInr: 500, loyaltyMonths: 3,
  slots: [{ from: 540, to: 660 }, { from: 705, to: 825 }, { from: 900, to: 1020 }], workDays: [1, 2, 3, 4, 5, 6], dayVisits: 3, gapMin: 45, graceMin: 10,
  guaranteeInr: 18500, paidLeaveDays: 1, leaveDayInr: 712, noticeDays: 7,
  cycle: "MONTHLY", questionsBy: 3, payBy: 5, advanceDay: 16, advancePct: 50, gigPct: 1,
};

/** The pay on each level is for a visit of this length. Longer and shorter visits are paid by the same rate. */
export const BASE_MIN = 120;
/** Rounded to five rupees. A free assessment has no price and a fixed fee. An emergency adds a fixed sum. Travel is on top. */
export function payFor(r: PayRules, type: ServiceType, at: LevelKey) {
  const s = service(type);
  return s.inr ? Math.round((r.levels[at].pay * s.minutes) / BASE_MIN / 5) * 5 + (type === "EMERGENCY_SUPPORT" ? r.emergencyInr : 0) : r.assessmentInr;
}

export interface Track { visits: number; rating: number; reviews: number; onTime: number; timed: number; /** For each family, how many months in a row they have been visited. */ runs: number[] }
/** Too few reviews or arrival times say nothing yet, so they hold nobody back. */
export const MIN_REVIEWS = 3, MIN_TIMED = 5;
export const keptFor = (t: Track, months: number) => t.runs.filter((r) => r >= Math.max(1, months)).length;
export const qualityOk = (l: Level, t: Track) => (t.reviews < MIN_REVIEWS || t.rating >= l.rating) && (t.timed < MIN_TIMED || t.onTime >= l.onTime);
const reaches = (l: Level, t: Track) => t.visits >= l.visits && (!l.families || keptFor(t, l.months) >= l.families) && qualityOk(l, t);
export const levelFor = (r: PayRules, t: Track): LevelKey => [...LEVEL_KEYS].reverse().find((k) => reaches(r.levels[k], t)) ?? "STANDARD";
/** Levels go up by themselves. They never go down by themselves: when quality slips, our desk is told and talks to the person first. */
export function review(r: PayRules, now: LevelKey, t: Track, paused: boolean): { level: LevelKey; talk: boolean } {
  const got = levelFor(r, t), up = LEVEL_KEYS.indexOf(got) > LEVEL_KEYS.indexOf(now);
  return { level: up && !paused ? got : now, talk: !qualityOk(r.levels[now], t) };
}
/** What is still missing for the next level, in words. Null at the top. */
export function toNext(r: PayRules, t: Track, now: LevelKey) {
  const key = LEVEL_KEYS[LEVEL_KEYS.indexOf(now) + 1];
  if (!key) return null;
  const l = r.levels[key], v = Math.max(0, l.visits - t.visits), have = l.families ? keptFor(t, l.months) : 0, f = Math.max(0, l.families - have);
  const need = [v && `${v} more ${v === 1 ? "visit" : "visits"}`, f && `${f} more ${f === 1 ? "family" : "families"} kept for ${l.months} months`, t.reviews >= MIN_REVIEWS && t.rating < l.rating && `a rating of ${l.rating}`, t.timed >= MIN_TIMED && t.onTime < l.onTime && `${l.onTime}% on time`].filter(Boolean) as string[];
  return { key, have, need };
}

export const monthOf = (day: string) => day.slice(0, 7);
export const isMonth = (s: unknown): s is string => typeof s === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(s);
export const monthStart = (m: string) => new Date(`${m}-01T00:00:00+05:30`);
export function addMonths(m: string, n: number) { const d = new Date(`${m}-15T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); }
export const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
export function monthDays(m: string) { const n = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)), 0)).getUTCDate(); return Array.from({ length: n }, (_, i) => `${m}-${String(i + 1).padStart(2, "0")}`); }
/** How many months in a row, ending with this one, have at least one visit. */
export function runUpTo(months: Set<string>, last: string) { let n = 0; for (let m = last; months.has(m); m = addMonths(m, -1)) n++; return n; }
/** The last day that a payout prepared now covers: the end of last month, or last Sunday. */
export function payUpTo(cycle: PayRules["cycle"], now = new Date()) {
  const c = istClock(now), back = cycle === "MONTHLY" ? c.getUTCDate() : c.getUTCDay() || 7;
  return new Date(c.getTime() - back * 86400_000).toISOString().slice(0, 10);
}

const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();
/** The least a guaranteed helper gets for a month: in proportion when they start part-way, less any days off beyond the paid ones. */
export function guaranteeFor(r: PayRules, month: string, since: string, leave: { fromDay: string; toDay: string }[], until = "9999") {
  const all = monthDays(month).filter((d) => r.workDays.includes(weekday(d))), served = all.filter((d) => d >= since && d <= until);
  const off = served.filter((d) => leave.some((l) => l.fromDay <= d && d <= l.toDay)).length;
  const full = all.length ? Math.round((r.guaranteeInr * served.length) / all.length) : 0;
  return { least: Math.max(0, full - Math.max(0, off - r.paidLeaveDays) * r.leaveDayInr), off };
}

/** What a family pays for one visit at the cheapest, when they use every visit in a plan. */
export const cheapestPlanVisit = () => Math.min(...PLANS.filter((p) => p.credits > 0).map((p) => Math.round(p.inr / p.credits)));
export const PAID_BY_TIME = SERVICES.filter((s) => s.inr > 0).map((s) => s.type);

/** All slots on every working day, as minutes on each weekday. */
export const pickKey = (day: number, slot: number) => `${day}-${slot}`;
export const allPicks = (r: Pick<PayRules, "workDays" | "slots">) => r.workDays.flatMap((d) => r.slots.map((_, i) => pickKey(d, i)));
/** Slots next to each other count as one stretch, because a doctor's appointment does not keep to our slots. */
const NEXT_TO = 90;
export function weekFrom(r: Pick<PayRules, "slots">, picks: string[]) {
  const out: string[] = [], days: number[] = []; let lo = 1440, hi = 0;
  for (let d = 0; d < 7; d++) {
    const mine = r.slots.filter((_, i) => picks.includes(pickKey(d, i))), joined: { from: number; to: number }[] = [];
    for (const s of mine) { const last = joined.at(-1); if (last && s.from - last.to <= NEXT_TO) last.to = s.to; else joined.push({ ...s }); }
    if (joined.length) days.push(d);
    for (const j of joined) { out.push(`${d}:${j.from}-${j.to}`); lo = Math.min(lo, j.from); hi = Math.max(hi, j.to); }
  }
  return { week: out.join(","), workDays: days.join(","), workFrom: lo, workTo: hi };
}
export const startHours = (r: PayRules) => weekFrom(r, allPicks(r));
/** Someone who gives us whole working days, so they are asked first and their day fills up. */
export const fullDay = (r: PayRules, h: { workType: string; week: string | null }) => h.workType === "GUARANTEED" || h.week === startHours(r).week;
