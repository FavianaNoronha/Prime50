import "server-only";
import type { Booking, CompanionProfile, ParentProfile, Prisma, User } from "@prisma/client";
import { HttpError } from "./api";
import { assertParent } from "./access";
import { BACKUP_SLA_HOURS, rescheduleProblem } from "./booking-rules";
import { BRAND, service } from "./catalog";
import { db } from "./db";
import { TIERS, tierCan, tooClose, type Slot } from "./dispatch-rules";
import { firstName, fmtDateTime, money } from "./format";
import { comingLeave, worksAt } from "./helper";
import { rankForVisit } from "./nearby";
import { offerPay, readRules } from "./pay";
import { policeOk } from "./work-rules";
import { visitsWith, whyNotUsual } from "./usual";
import { notifyFamily, notifyOps, notifyOther } from "./notifications";
import { contactOf } from "./phone";

type Tx = Prisma.TransactionClient;
const ACTIVE = ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS"] as const;
const CLUB_MIN = 90;

/** Anything already in this companion's day that is too close to the slot, counting travel time. */
export async function findClash(tx: Tx, companionId: string, slot: Slot, skip: { bookingId?: string; eventId?: string } = {}): Promise<Slot & { what: string } | null> {
  const near = { gt: new Date(slot.scheduledAt.getTime() - 24 * 3600_000), lt: new Date(slot.scheduledAt.getTime() + 24 * 3600_000) };
  const [visits, clubs] = await Promise.all([
    tx.booking.findMany({ where: { companionId, id: { not: skip.bookingId }, status: { in: [...ACTIVE] }, scheduledAt: near } }),
    tx.communityEvent.findMany({ where: { hostId: companionId, id: { not: skip.eventId }, cancellationReason: null, eventDate: near } }),
  ]);
  // A visit that has overrun is still going on now, whatever was planned.
  const busy = [
    ...visits.map((v) => ({ what: "visit", scheduledAt: v.scheduledAt, durationMin: v.status === "IN_PROGRESS" ? Math.max(v.durationMin, Math.ceil((Date.now() - v.scheduledAt.getTime()) / 60_000)) : v.durationMin })),
    ...clubs.map((e) => ({ what: "club event", scheduledAt: e.eventDate, durationMin: CLUB_MIN })),
  ];
  const { gapMin } = await readRules(tx);
  return busy.find((b) => tooClose(b, slot, gapMin)) ?? null;
}

/** Takes a lock on one companion's calendar, so two assignments at the same moment are checked one after the other. */
const lockCalendar = (tx: Tx, id: string) => tx.companionProfile.update({ where: { id }, data: { scheduleVersion: { increment: 1 } }, include: { user: true } });

export async function place(tx: Tx, b: Booking, companionId: string, from: ("PENDING" | "ASSIGNED")[] = ["PENDING", "ASSIGNED"], agreed?: { payInr: number; travelInr: number; payLevel: string }) {
  const c = await lockCalendar(tx, companionId);
  if (!c.isActive || !c.aadhaarVerified || !c.policeVerified) throw new HttpError(400, "Only active, fully verified companions can be assigned.");
  if (!policeOk(c, b.scheduledAt)) throw new HttpError(400, `${c.user.name}'s police check will have run out by then. Ask for a new certificate first.`);
  if (!tierCan(c.tier, b.serviceType)) throw new HttpError(400, `${service(b.serviceType).name} needs a ${TIERS[service(b.serviceType).tier].name.toLowerCase()}. ${c.user.name} is a ${TIERS[c.tier].name.toLowerCase()}.`);
  const blocked = await tx.companionPreference.findUnique({ where: { parentId_companionId: { parentId: b.parentId, companionId } } });
  if (blocked?.preference === "DO_NOT_MATCH") throw new HttpError(400, `This family has asked for someone other than ${c.user.name}.`);
  const clash = await findClash(tx, companionId, b, { bookingId: b.id });
  if (clash) throw new HttpError(409, `${c.user.name} has a ${clash.what} at ${fmtDateTime(clash.scheduledAt)}. We keep ${(await readRules(tx)).gapMin} minutes for travel between visits.`);
  const helperNote = await whyNotUsual(tx, b, c);
  const pay = agreed ?? (await offerPay(c, b.serviceType, tx));
  const done = await tx.booking.updateMany({ where: { id: b.id, status: { in: from } }, data: { companionId, ...pay, status: "ASSIGNED", assignedAt: new Date(), arrivedAt: null, etaAt: null, helperNote } });
  if (!done.count) throw new HttpError(409, "This visit just changed. Please refresh.");
  await tx.jobOffer.updateMany({ where: { bookingId: b.id, status: "OPEN" }, data: { status: "WITHDRAWN", answeredAt: new Date() } });
  return { ...c, helperNote, earns: pay.payInr + pay.travelInr };
}

/** Tells the family who is coming, and the companion where to go. */
export async function announce(b: Booking & { parent: ParentProfile }, c: CompanionProfile & { user: User; helperNote: string | null; earns: number }) {
  await notifyFamily(b.parent, `${c.user.name} (${c.qualification}) will be with ${firstName(b.parent.fullName)} on ${fmtDateTime(b.scheduledAt)}. ID and police checks are done.${c.helperNote ? ` ${c.helperNote}` : ""}`, b.id);
  await notifyOther(contactOf(c.user), `New visit: ${b.parent.fullName}, ${fmtDateTime(b.scheduledAt)}, ${b.hospitalOrLocation}. You earn ${money(c.earns, "INR")}.`, { bookingId: b.id });
}

export async function assignCompanion(bookingId: string, companionId: string) {
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: { parent: true } });
  if (!b) throw new HttpError(404, "Booking not found.");
  if (!(await db.companionProfile.findUnique({ where: { id: companionId } }))) throw new HttpError(404, "Companion not found.");
  if (b.status !== "PENDING" && b.status !== "ASSIGNED") throw new HttpError(400, "This visit has already started.");
  const c = await db.$transaction((tx) => place(tx, b, companionId));
  await announce(b, c);
  return c;
}

/** P1: gives a visit to the next suitable companion who is free, or leaves it at the top of dispatch. */
export async function dispatchBackup(bookingId: string) {
  const b = await db.booking.findUniqueOrThrow({ where: { id: bookingId }, include: { parent: true, events: { where: { kind: "NO_SHOW" } } } });
  const failed = b.events.map((e) => e.companionId);
  const [all, prefs, seen] = await Promise.all([
    db.companionProfile.findMany({ where: { isActive: true, aadhaarVerified: true, policeVerified: true, takingJobs: true }, include: { user: true, ...comingLeave() } }),
    db.companionPreference.findMany({ where: { parentId: b.parentId } }),
    visitsWith(b.parentId),
  ]);
  for (const { c, full } of await rankForVisit(b, all, prefs, seen)) {
    if (full || failed.includes(c.id) || !worksAt(c, c.leave, b)) continue;
    try {
      await assignCompanion(b.id, c.id);
      await db.bookingEvent.create({ data: { bookingId: b.id, companionId: c.id, kind: "BACKUP", byName: BRAND, note: `${c.user.name} takes over this visit.` } });
      return c;
    } catch (e) {
      if (!(e instanceof HttpError)) throw e; // busy or not suitable: try the next person
    }
  }
  await notifyOps(`P1: no helper is free for ${b.parent.fullName}, ${fmtDateTime(b.scheduledAt)}. Someone must be found within ${BACKUP_SLA_HOURS} hours.`, { parentId: b.parentId, bookingId: b.id });
  return null;
}

export async function rescheduleBooking(user: User, bookingId: string, when: Date, anyCompanion = false) {
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: { parent: true, companion: { include: { user: true } } } });
  if (!b) throw new HttpError(404, "Booking not found.");
  await assertParent(user, b.parentId);
  const problem = rescheduleProblem(user.role === "ADMIN" ? { ...b, rescheduledCount: 0 } : b);
  if (problem) throw new HttpError(400, problem);
  if (Number.isNaN(when.getTime()) || when.getTime() < Date.now() + 30 * 60_000) throw new HttpError(400, "Please choose a time at least 30 minutes from now.");
  if (when.getTime() > Date.now() + 180 * 86400_000) throw new HttpError(400, "Please choose a date within the next six months.");
  if (when.getTime() === b.scheduledAt.getTime()) throw new HttpError(400, "That is the time it is already booked for.");

  const kept = await db.$transaction(async (tx) => {
    let keep = !!b.companionId;
    if (b.companionId) {
      const c = await lockCalendar(tx, b.companionId);
      const clash = await findClash(tx, b.companionId, { scheduledAt: when, durationMin: b.durationMin }, { bookingId: b.id });
      if (clash && !anyCompanion) throw new HttpError(409, `${firstName(c.user.name)} is busy then. Choose another time, or let us send someone else.`);
      keep = !clash;
    }
    const done = await tx.booking.updateMany({
      where: { id: b.id, status: b.status, companionId: b.companionId, rescheduledCount: b.rescheduledCount },
      data: { slotKey: null, scheduledAt: when, rescheduledCount: { increment: user.role === "ADMIN" ? 0 : 1 }, ...(b.companionId && !keep && { companionId: null, payInr: null, travelInr: null, payLevel: null, status: "PENDING", assignedAt: null }) },
    });
    if (!done.count) throw new HttpError(409, "This visit just changed. Please refresh.");
    await tx.jobOffer.updateMany({ where: { bookingId: b.id, status: "OPEN" }, data: { status: "WITHDRAWN", answeredAt: new Date() } });
    await tx.bookingEvent.create({ data: { bookingId: b.id, companionId: b.companionId, kind: "RESCHEDULED", byName: user.name, note: `Moved from ${fmtDateTime(b.scheduledAt)} to ${fmtDateTime(when)}` } });
    return keep;
  });
  await notifyFamily(b.parent, `Moved: ${firstName(b.parent.fullName)}'s visit is now on ${fmtDateTime(when)}.${b.companion ? (kept ? ` ${b.companion.user.name} is still coming.` : " We are choosing a new helper.") : ""}`, b.id);
  if (b.companion) await notifyOther(contactOf(b.companion.user), kept ? `Visit moved: ${b.parent.fullName} is now on ${fmtDateTime(when)}.` : `The visit with ${b.parent.fullName} on ${fmtDateTime(b.scheduledAt)} has moved to someone else.`, { bookingId: b.id });
  return { scheduledAt: when, companionKept: kept };
}
