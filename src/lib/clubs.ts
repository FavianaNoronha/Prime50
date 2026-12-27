import "server-only";
import type { CommunityEvent, Prisma, User } from "@prisma/client";
import { HttpError } from "./api";
import { db } from "./db";
import { findClash } from "./dispatch-engine";
import { fmtDateTime } from "./format";
import { notifyMember, notifyOther } from "./notifications";
import { contactOf } from "./phone";

type Tx = Prisma.TransactionClient;

/** Takes a seat if there is one. The check and the count are one statement, so the last seat cannot go twice. */
const takeSeat = async (tx: Tx, eventId: string) =>
  (await tx.communityEvent.updateMany({ where: { id: eventId, OR: [{ maxCapacity: null }, { rsvpCount: { lt: db.communityEvent.fields.maxCapacity } }] }, data: { rsvpCount: { increment: 1 } } })).count > 0;

async function tell(userId: string, text: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId }, include: { parentProfile: true } });
  if (u.parentProfile) await notifyMember(u.parentProfile, text);
  else await notifyOther(contactOf(u), text);
}

/** Moves people up from the waiting list, longest wait first, while there are seats. */
async function promote(tx: Tx, eventId: string) {
  const moved: string[] = [];
  for (;;) {
    const next = await tx.eventRsvp.findFirst({ where: { eventId, status: "WAITLIST" }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    if (!next || !(await takeSeat(tx, eventId))) return moved;
    await tx.eventRsvp.update({ where: { id: next.id }, data: { status: "GOING" } });
    moved.push(next.userId);
  }
}
const tellPromoted = async (e: CommunityEvent, ids: string[]) => {
  for (const id of ids) await tell(id, `A place has opened up, and it is yours! ${e.title}, ${fmtDateTime(e.eventDate)}, ${e.location}. If you cannot come, please let us know in the app.`);
};

export async function setRsvp(user: User, eventId: string, going: boolean) {
  const { event, status, moved } = await db.$transaction(async (tx) => {
    // Writing first takes the lock, so everything read after it is current.
    await tx.communityEvent.updateMany({ where: { id: eventId }, data: { rsvpCount: { increment: 0 } } });
    const event = await tx.communityEvent.findUnique({ where: { id: eventId } });
    if (!event || event.eventDate < new Date()) throw new HttpError(404, "That event has finished.");
    const key = { eventId_userId: { eventId, userId: user.id } };
    const had = await tx.eventRsvp.findUnique({ where: key });
    if (going) {
      if (event.cancellationReason) throw new HttpError(400, "That event is cancelled.");
      if (had) return { event, status: had.status, moved: [] };
      const status = (await takeSeat(tx, eventId)) ? "GOING" : "WAITLIST";
      await tx.eventRsvp.create({ data: { eventId, userId: user.id, status } });
      return { event, status, moved: [] };
    }
    if (!had) return { event, status: null, moved: [] };
    await tx.eventRsvp.delete({ where: key });
    if (had.status === "GOING") await tx.communityEvent.update({ where: { id: eventId }, data: { rsvpCount: { decrement: 1 } } });
    return { event, status: null, moved: event.cancellationReason ? [] : await promote(tx, eventId) };
  });
  await tellPromoted(event, moved);
  return { going: status === "GOING", waiting: status === "WAITLIST" };
}

async function everyone(eventId: string, text: string) {
  const all = await db.eventRsvp.findMany({ where: { eventId } });
  for (const r of all) await tell(r.userId, text);
  const e = await db.communityEvent.findUniqueOrThrow({ where: { id: eventId }, include: { host: { include: { user: true } } } });
  if (e.host) await notifyOther(contactOf(e.host.user), text);
  return all.length;
}

const live = async (id: string) => {
  const e = await db.communityEvent.findUnique({ where: { id } });
  if (!e || e.cancellationReason || e.eventDate < new Date()) throw new HttpError(400, "That event has finished or is already cancelled.");
  return e;
};
async function hostFree(tx: Tx, hostId: string, eventId: string | undefined, when: Date) {
  const c = await tx.companionProfile.update({ where: { id: hostId }, data: { scheduleVersion: { increment: 1 } }, include: { user: true } });
  if (!c.isActive) throw new HttpError(400, `${c.user.name} is not active.`);
  const clash = await findClash(tx, hostId, { scheduledAt: when, durationMin: 90 }, { eventId });
  if (clash) throw new HttpError(409, `${c.user.name} has a ${clash.what} at ${fmtDateTime(clash.scheduledAt)}. Choose another time or host.`);
}

/** Rain stopped play. With no date it moves by a week, and everyone who signed up is told. */
export async function moveForWeather(id: string, when?: Date) {
  const e = await live(id);
  const to = when ?? new Date(e.eventDate.getTime() + 7 * 86400_000);
  if (Number.isNaN(to.getTime()) || to <= new Date()) throw new HttpError(400, "Please choose a day that is still to come.");
  await db.$transaction(async (tx) => {
    if (e.hostId) await hostFree(tx, e.hostId, id, to);
    await tx.communityEvent.update({ where: { id }, data: { eventDate: to, weatherNote: `Moved from ${fmtDateTime(e.eventDate)} because of the weather` } });
  });
  return { told: await everyone(id, `Rain check! ${e.title} moves to ${fmtDateTime(to)}, same place. Your place is kept. If the new day does not suit you, please let us know in the app.`), eventDate: to };
}

export async function cancelForWeather(id: string) {
  const e = await live(id);
  await db.communityEvent.update({ where: { id }, data: { cancellationReason: "WEATHER_CLUB_CANCEL", weatherNote: "Cancelled because of the weather" } });
  return { told: await everyone(id, `Sorry, ${e.title} on ${fmtDateTime(e.eventDate)} is cancelled because of the weather. There is nothing to pay. We hope to see you at the next one.`) };
}

export type EventInput = Pick<Prisma.CommunityEventUncheckedCreateInput, "city" | "title" | "category" | "description" | "location" | "maxCapacity" | "hostId"> & { eventDate: Date };
export async function saveEvent(d: EventInput, id?: string) {
  if (d.eventDate <= new Date()) throw new HttpError(400, "Please choose a day that is still to come.");
  if (id) await live(id);
  const { event, moved } = await db.$transaction(async (tx) => {
    if (d.hostId) await hostFree(tx, d.hostId, id, d.eventDate);
    const event = id ? await tx.communityEvent.update({ where: { id }, data: d }) : await tx.communityEvent.create({ data: d });
    // More seats means people on the waiting list can come in.
    return { event, moved: id ? await promote(tx, id) : [] };
  });
  await tellPromoted(event, moved);
  return event;
}
