import "server-only";
import type { User } from "@prisma/client";
import { HttpError } from "./api";
import { BRAND, CITIES, service } from "./catalog";
import { db } from "./db";
import { announce, findClash, place } from "./dispatch-engine";
import { fmtDateTime, fmtDay, fmtTime, money } from "./format";
import { comingLeave, worksAt } from "./helper";
import { rankForVisit } from "./nearby";
import { offerPay } from "./pay";
import { visitsWith } from "./usual";
import { notifyOps, notifyOther } from "./notifications";
import { answerBy } from "./offer-rules";
import { contactOf } from "./phone";

const waiting = (now: Date) => ({ status: "PENDING" as const, scheduledAt: { gt: now } });

/** Asks the next suitable companion who is free and taking jobs. Does nothing while someone is still thinking. */
export async function offerNext(bookingId: string, now = new Date()) {
  const b = await db.booking.findFirst({ where: { id: bookingId, ...waiting(now) }, include: { parent: true, offers: true, events: { where: { kind: { in: ["NO_SHOW", "NO_HELPER"] } } } } });
  if (!b || b.offers.some((o) => o.status === "OPEN")) return null;
  const asked = new Set([...b.offers.filter((o) => o.forTime.getTime() === b.scheduledAt.getTime()).map((o) => o.companionId), ...b.events.filter((e) => e.kind === "NO_SHOW").map((e) => e.companionId)]);
  const [all, prefs, seen] = await Promise.all([
    db.companionProfile.findMany({ where: { isActive: true, aadhaarVerified: true, policeVerified: true, takingJobs: true }, include: { user: true, ...comingLeave() } }),
    db.companionPreference.findMany({ where: { parentId: b.parentId } }),
    visitsWith(b.parentId),
  ]);
  for (const { c, full } of await rankForVisit(b, all, prefs, seen, now)) {
    if (full || asked.has(c.id) || !worksAt(c, c.leave, b) || (await findClash(db, c.id, b))) continue;
    const expiresAt = answerBy(now, b.scheduledAt), s = service(b.serviceType), pay = await offerPay(c, b.serviceType);
    const offer = await db.$transaction(async (tx) => {
      // Touching the visit first makes two timers wait for each other, so only one request goes out.
      const still = await tx.booking.updateMany({ where: { id: b.id, status: "PENDING", scheduledAt: b.scheduledAt }, data: { status: "PENDING" } });
      if (!still.count || (await tx.jobOffer.count({ where: { bookingId: b.id, status: "OPEN" } }))) return null;
      return tx.jobOffer.create({ data: { bookingId: b.id, companionId: c.id, forTime: b.scheduledAt, expiresAt, ...pay, createdAt: now } });
    });
    if (!offer) return null;
    // Nothing about the member goes out before the companion accepts.
    await notifyOther(contactOf(c.user), `New job request: ${s.name}, ${fmtDateTime(b.scheduledAt)}, ${CITIES[b.parent.city].label}. You earn ${money(pay.payInr + pay.travelInr, "INR")}. Please answer by ${fmtDay(expiresAt)}, ${fmtTime(expiresAt)}, in ${BRAND}.`, { bookingId: b.id });
    return offer;
  }
  // Ops hears once for each visit time. The visit stays open, so someone who switches on later is still asked.
  const mark = b.scheduledAt.toISOString();
  if (!b.events.some((e) => e.kind === "NO_HELPER" && e.note === mark)) {
    await db.bookingEvent.create({ data: { bookingId: b.id, kind: "NO_HELPER", byName: BRAND, note: mark } });
    await notifyOps(`Nobody has taken the visit for ${b.parent.fullName}, ${fmtDateTime(b.scheduledAt)}. Please choose someone in Dispatch.`, { parentId: b.parentId, bookingId: b.id });
  }
  return null;
}

/** Closes requests nobody answered and asks the next person. Runs every minute, and whenever a companion looks at their list. */
export async function runOffers(now = new Date()) {
  await db.jobOffer.updateMany({ where: { status: "OPEN", expiresAt: { lte: now } }, data: { status: "EXPIRED", answeredAt: now } });
  await db.jobOffer.updateMany({ where: { status: "OPEN", booking: { OR: [{ status: { not: "PENDING" } }, { scheduledAt: { lte: now } }] } }, data: { status: "WITHDRAWN", answeredAt: now } });
  const open = await db.booking.findMany({ where: { ...waiting(now), offers: { none: { status: "OPEN" } } }, select: { id: true }, orderBy: { scheduledAt: "asc" }, take: 50 });
  const sent = [];
  for (const { id } of open) { const o = await offerNext(id, now); if (o) sent.push({ bookingId: id, companionId: o.companionId }); }
  return sent;
}

const mine = async (user: User, id: string) => {
  const o = await db.jobOffer.findUnique({ where: { id }, include: { companion: true } });
  if (!o || o.companion.userId !== user.id) throw new HttpError(404, "That job request is not here any more.");
  return o;
};

export async function acceptOffer(user: User, id: string) {
  const o = await mine(user, id);
  const { b, c } = await db.$transaction(async (tx) => {
    const won = await tx.jobOffer.updateMany({ where: { id, status: "OPEN", expiresAt: { gt: new Date() } }, data: { status: "ACCEPTED", answeredAt: new Date() } });
    const b = won.count ? await tx.booking.findFirst({ where: { id: o.bookingId, status: "PENDING", scheduledAt: o.forTime }, include: { parent: true } }) : null;
    if (!b) throw new HttpError(409, "Sorry, this job is no longer open. We will send you the next one.");
    return { b, c: await place(tx, b, o.companionId, ["PENDING"], o.payInr !== null ? { payInr: o.payInr, travelInr: o.travelInr ?? 0, payLevel: o.payLevel ?? "STANDARD" } : undefined) };
  });
  await announce(b, c);
  return { bookingId: b.id };
}

/** Saying no costs nothing. The next person is asked at once. */
export async function declineOffer(user: User, id: string) {
  const o = await mine(user, id);
  const done = await db.jobOffer.updateMany({ where: { id, status: "OPEN" }, data: { status: "DECLINED", answeredAt: new Date() } });
  if (done.count) await offerNext(o.bookingId);
}

/** The companion's own switch. Visits they have already accepted stay theirs. */
export async function setTakingJobs(user: User, on: boolean) {
  const c = await db.companionProfile.update({ where: { userId: user.id }, data: { takingJobs: on } });
  if (on) { await runOffers(); return; }
  const open = await db.jobOffer.findMany({ where: { companionId: c.id, status: "OPEN" } });
  for (const o of open) await declineOffer(user, o.id);
}

/** What a companion may know before accepting: no name, address, notes or health details. */
export async function openOffers(companionId: string) {
  const rows = await db.jobOffer.findMany({ where: { companionId, status: "OPEN", expiresAt: { gt: new Date() }, booking: { status: "PENDING" } }, include: { booking: { include: { parent: { select: { city: true, languages: true } } } } }, orderBy: { expiresAt: "asc" } });
  return rows.map((o) => {
    const s = service(o.booking.serviceType);
    return { id: o.id, expiresAt: o.expiresAt.toISOString(), service: s.name, at: o.forTime.toISOString(), minutes: o.booking.durationMin, area: CITIES[o.booking.parent.city].label, languages: o.booking.parent.languages, payInr: (o.payInr ?? s.payoutInr) + (o.travelInr ?? 0), travelInr: o.travelInr ?? 0 };
  });
}
export type OfferView = Awaited<ReturnType<typeof openOffers>>[number];
