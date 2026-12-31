import "server-only";
import { cache } from "react";
import type { CompanionProfile, Prisma, ServiceType, User } from "@prisma/client";
import { HttpError } from "./api";
import { URGENT_TOPIC } from "./case-rules";
import { db } from "./db";
import { earnings, visitPay, type Earning } from "./earnings";
import { firstName, fmtDate, istDate, money } from "./format";
import { notifyOps, notifyOther } from "./notifications";
import { contactOf } from "./phone";
import { LEVEL_NAME, START_RULES, addMonths, allPicks, asLevel, guaranteeFor, monthDays, monthName, monthOf, monthStart, payFor, pickKey, review, rulesSchema, runUpTo, startHours, type LevelKey, type PayRules, type Track } from "./pay-rules";
import { weekOf } from "./work-rules";

type Tx = Prisma.TransactionClient;
const DONE = { in: ["COMPLETED", "REPORT_SENT"] as ("COMPLETED" | "REPORT_SENT")[] };
const DAY = 86400_000;

/** The newest rules. Every change is kept, so anyone can see who changed what and when. */
export async function readRules(tx: Tx = db): Promise<PayRules> {
  const row = await tx.payRule.findFirst({ orderBy: { createdAt: "desc" } });
  const r = row && rulesSchema.safeParse(JSON.parse(row.json));
  return r?.success ? r.data : START_RULES;
}
export const payRules = cache(() => readRules(db));
export async function saveRules(user: User, rules: PayRules) { await db.payRule.create({ data: { json: JSON.stringify(rules), madeBy: user.name } }); }

/** What this helper earns for a visit taken now. It is written on the visit, so later changes never touch it. */
export async function offerPay(c: Pick<CompanionProfile, "payLevel">, type: ServiceType, tx: Tx = db) {
  const rules = await readRules(tx), payLevel = asLevel(c.payLevel);
  return { payInr: payFor(rules, type, payLevel), travelInr: rules.travelInr, payLevel };
}

type Who = Pick<CompanionProfile, "id" | "rating" | "reviewCount" | "completedVisits">;
/** Everything a level looks at, up to a moment. `last` is the month a family's run of months has to reach. */
export async function trackOf(c: Who, rules: PayRules, until = new Date(), closing = false): Promise<Track> {
  const rows = await db.booking.findMany({ where: { companionId: c.id, status: DONE }, select: { parentId: true, scheduledAt: true, arrivedAt: true, checkInAt: true } });
  const done = rows.filter((r) => r.scheduledAt < until), at = done.flatMap((r) => { const a = r.arrivedAt ?? r.checkInAt; return a ? [a.getTime() <= r.scheduledAt.getTime() + rules.graceMin * 60_000] : []; });
  const months = new Map<string, Set<string>>(), last = monthOf(istDate(new Date(until.getTime() - 1)));
  for (const r of done) months.set(r.parentId, (months.get(r.parentId) ?? new Set()).add(monthOf(istDate(r.scheduledAt))));
  return {
    // The count families see, without anything done since.
    visits: Math.max(done.length, c.completedVisits - (rows.length - done.length)), rating: c.rating, reviews: c.reviewCount,
    onTime: at.length ? Math.round((at.filter(Boolean).length / at.length) * 100) : 100, timed: at.length,
    // Early in a month most families have not been seen yet, so a run may also end with the month before.
    runs: [...months.values()].map((m) => Math.max(runUpTo(m, last), closing ? 0 : runUpTo(m, addMonths(last, -1)))),
  };
}

/** Once a month has ended: loyalty bonuses, the difference up to a guarantee, and levels for the new month. Safe to run again. */
export async function closeMonths(now = new Date()) {
  const month = addMonths(monthOf(istDate(now)), -1), day = monthDays(month).at(-1)!, end = monthStart(addMonths(month, 1));
  const open = await db.companionProfile.findMany({ where: { OR: [{ monthClosed: null }, { monthClosed: { lt: month } }], AND: { OR: [{ isActive: true }, { bookings: { some: { status: DONE } } }] } }, include: { user: true, leave: { where: { fromDay: { lte: day }, toDay: { gte: `${month}-01` } } } } });
  if (!open.length) return 0;
  const rules = await readRules();
  for (const c of open) {
    const [track, visits, unhappy] = await Promise.all([
      trackOf(c, rules, end, true),
      db.booking.findMany({ where: { companionId: c.id, status: DONE, scheduledAt: { lt: end } }, include: { parent: { select: { fullName: true } } } }),
      db.supportCase.findMany({ where: { status: { not: "CLOSED" }, topic: { in: [URGENT_TOPIC, "A visit went wrong"] }, userId: { not: c.userId }, bookingId: { not: null } }, select: { bookingId: true } }),
    ]);
    const paused = !!unhappy.length && !!(await db.booking.count({ where: { id: { in: unhappy.map((u) => u.bookingId!) }, companionId: c.id } }));
    const extras: { kind: string; amount: number; note: string; key: string }[] = [];
    for (const parentId of new Set(visits.map((v) => v.parentId))) {
      const own = visits.filter((v) => v.parentId === parentId), run = runUpTo(new Set(own.map((v) => monthOf(istDate(v.scheduledAt)))), month);
      if (rules.loyaltyInr && run && run % rules.loyaltyMonths === 0) extras.push({ kind: "LOYALTY", amount: rules.loyaltyInr, note: `${firstName(own[0].parent.fullName)}, ${run} months with you`, key: `loyalty:${c.id}:${parentId}:${month}` });
    }
    const until = c.guaranteedTo ?? "9999";
    if (c.guaranteedFrom && c.guaranteedFrom <= day && until >= `${month}-01`) {
      const { least } = guaranteeFor(rules, month, c.guaranteedFrom, c.leave, until), earned = visits.filter((v) => { const d = istDate(v.scheduledAt); return monthOf(d) === month && d >= c.guaranteedFrom! && d <= until; }).reduce((n, v) => n + visitPay(v), 0);
      if (least > earned) extras.push({ kind: "GUARANTEE", amount: least - earned, note: `Up to ${money(least, "INR")} for ${monthName(month)}`, key: `guarantee:${c.id}:${month}` });
    }
    const was = asLevel(c.payLevel), next = review(rules, was, track, paused);
    const mine = await db.$transaction(async (tx) => {
      const won = await tx.companionProfile.updateMany({ where: { id: c.id, monthClosed: c.monthClosed }, data: { monthClosed: month, payLevel: next.level } });
      if (!won.count) return false; // another timer has just done this one
      if (extras.length) await tx.payExtra.createMany({ data: extras.map((e) => ({ ...e, companionId: c.id, day })) });
      if (next.level !== was) await tx.levelChange.create({ data: { companionId: c.id, from: was, to: next.level, reason: `${track.visits} visits, rated ${track.rating.toFixed(1)}, ${track.onTime}% on time`, byName: "Monthly check" } });
      return true;
    });
    if (!mine) continue;
    if (next.level !== was) await notifyOther(contactOf(c.user), `Congratulations ${firstName(c.user.name)}! You are now at ${LEVEL_NAME[next.level]}. A two-hour visit pays you ${money(rules.levels[next.level].pay, "INR")} from now on.`);
    if (next.talk) await notifyOps(`${c.user.name} is below the rating or on-time mark for ${LEVEL_NAME[was]}. Please talk with them. Their level stays until you change it under Companions.`);
  }
  return open.length;
}

/** Only a person lowers a level, and only with a reason. */
export async function setLevel(staff: User, id: string, to: LevelKey, reason: string) {
  const c = await db.companionProfile.findUnique({ where: { id }, include: { user: true } });
  if (!c) throw new HttpError(404, "Helper not found.");
  const was = asLevel(c.payLevel);
  if (was === to) throw new HttpError(400, `They are at ${LEVEL_NAME[to]} already.`);
  await db.$transaction([db.companionProfile.update({ where: { id }, data: { payLevel: to } }), db.levelChange.create({ data: { companionId: id, from: was, to, reason, byName: staff.name } })]);
  await notifyOther(contactOf(c.user), `Hello ${firstName(c.user.name)}. Your level is now ${LEVEL_NAME[to]}. Reason: ${reason}. Visits you have already accepted keep their pay. If you disagree, please write to us under Help.`);
}

/** Flexible, or whole days with a guaranteed minimum. */
export async function setWorkType(staff: User, id: string, workType: "FLEXIBLE" | "GUARANTEED", from?: string) {
  const c = await db.companionProfile.findUnique({ where: { id }, include: { user: true } });
  if (!c) throw new HttpError(404, "Helper not found.");
  const rules = await readRules();
  if (workType === "GUARANTEED" && (!from || from < `${monthOf(istDate())}-01` || from > istDate(new Date(Date.now() + 92 * DAY)))) throw new HttpError(400, "Please choose a first day in this month or the next three.");
  if (workType === c.workType) throw new HttpError(400, "That is how they work already.");
  // Days already worked under a guarantee stay covered until their month is closed.
  if (from && c.guaranteedTo && monthOf(from) <= monthOf(c.guaranteedTo)) throw new HttpError(400, "Their last guarantee ended that month. Please start the new one in a later month.");
  if (workType === "GUARANTEED" && c.guaranteedTo && (c.monthClosed ?? "") < monthOf(c.guaranteedTo)) throw new HttpError(400, "Their last guarantee is still being worked out. Please try again after the 1st.");
  await db.companionProfile.update({ where: { id }, data: workType === "GUARANTEED" ? { workType, guaranteedFrom: from, guaranteedTo: null, ...startHours(rules) } : { workType, guaranteedTo: istDate() } });
  await db.levelChange.create({ data: { companionId: id, from: c.workType, to: workType, reason: workType === "GUARANTEED" ? `Guarantee from ${from}` : "Guarantee ended", byName: staff.name } });
  await notifyOther(contactOf(c.user), workType === "GUARANTEED" ? `Hello ${firstName(c.user.name)}. From ${fmtDate(new Date(`${from}T12:00:00+05:30`))} you have a guaranteed minimum of ${money(rules.guaranteeInr, "INR")} a month. See Earnings for how it works.` : `Hello ${firstName(c.user.name)}. You now choose your own slots, and are paid for each visit without a monthly minimum.`);
}

export interface MonthSheet { month: string; visits: number; waiting: number; days: number; minutes: number; people: number; list: number; parts: [string, number][]; pay: number; unpaid: number; gig: number; lines: Earning[] }
const PART = { VISIT: "Visits", TRAVEL: "Travel", TIME: "Extra time", CANCELLED: "Cancelled visits", LOYALTY: "Loyalty bonus", GUARANTEE: "Up to your guaranteed minimum" } as const;
/** One helper's month: visits done, and how the pay was worked out. */
export async function monthSheet(companionId: string, month: string, rules: PayRules, all?: Earning[]): Promise<MonthSheet> {
  const visits = await db.booking.findMany({ where: { companionId, status: DONE, scheduledAt: { gte: monthStart(month), lt: monthStart(addMonths(month, 1)) } }, select: { parentId: true, status: true, scheduledAt: true, durationMin: true, serviceType: true } });
  const lines = (all ?? (await earnings(companionId))).filter((e) => monthOf(e.day) === month), ready = lines.filter((e) => !e.waiting), sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
  const parts = (Object.keys(PART) as (keyof typeof PART)[]).map((k): [string, number] => [PART[k], k === "TRAVEL" ? sum(ready.map((e) => e.travel)) : sum(ready.filter((e) => e.kind === k).map((e) => e.amount - e.travel))]);
  const pay = sum(ready.map((e) => e.amount));
  return {
    month, visits: visits.length, waiting: visits.filter((v) => v.status === "COMPLETED").length, days: new Set(visits.map((v) => istDate(v.scheduledAt))).size, minutes: sum(visits.map((v) => v.durationMin)), people: new Set(visits.map((v) => v.parentId)).size,
    list: sum(ready.map((e) => e.list)), parts: parts.filter(([k, v]) => v || k === "Visits"), pay, unpaid: sum(ready.filter((e) => !e.paid).map((e) => e.amount)), gig: Math.round((pay * rules.gigPct) / 100), lines,
  };
}
/** Every helper with work in a month, for the desk. */
export async function monthForAll(month: string, rules: PayRules) {
  const helpers = await db.companionProfile.findMany({ where: { OR: [{ isActive: true }, { bookings: { some: { status: DONE, scheduledAt: { gte: monthStart(month), lt: monthStart(addMonths(month, 1)) } } } }, { extras: { some: { day: { startsWith: month } } } }] }, include: { user: true } });
  return (await Promise.all(helpers.map(async (c) => ({ c, level: asLevel(c.payLevel), sheet: await monthSheet(c.id, month, rules) })))).sort((a, b) => b.sheet.pay - a.sheet.pay || a.c.user.name.localeCompare(b.c.user.name));
}

export const QUIET_DAYS = 30;
/** Families this helper used to visit who have not been seen for a month and have nothing booked. A reason to ring them, and nothing more. */
export async function quietFamilies(companionId: string, now = new Date()) {
  const rows = await db.booking.groupBy({ by: ["parentId"], where: { companionId, status: DONE }, _count: true, _max: { scheduledAt: true } }), ago = (d: Date) => (now.getTime() - d.getTime()) / DAY;
  const quiet = rows.filter((r) => r._count >= 2 && ago(r._max.scheduledAt!) > QUIET_DAYS && ago(r._max.scheduledAt!) < 180);
  const people = await db.parentProfile.findMany({ where: { id: { in: quiet.map((q) => q.parentId) }, bookings: { none: { OR: [{ scheduledAt: { gt: now }, status: { not: "CANCELLED" } }, { status: DONE, scheduledAt: { gt: new Date(now.getTime() - QUIET_DAYS * DAY) } }] } } }, select: { id: true, fullName: true } });
  return people.map((p) => { const q = quiet.find((x) => x.parentId === p.id)!; return { id: p.id, name: p.fullName, visits: q._count, last: q._max.scheduledAt! }; });
}
/** What the "When you work" form needs. */
export async function slotSet(c: Pick<CompanionProfile, "week" | "workType">) {
  const { slots, workDays } = await payRules(), week = c.week ? weekOf(c.week) : null;
  const mine = week && slots.flatMap((s, i) => week.filter((w) => w.from <= s.from && s.to <= w.to).map((w) => pickKey(w.day, i)));
  return { slots, full: allPicks({ slots, workDays }), mine, fixed: c.workType === "GUARANTEED" };
}
