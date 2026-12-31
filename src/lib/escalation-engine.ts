import "server-only";
import type { City, User } from "@prisma/client";
import { HttpError } from "./api";
import { assertParent } from "./access";
import { service } from "./catalog";
import { missedChai } from "./chai";
import { CHAI_LADDER, nextRung } from "./chai-ladder";
import { db } from "./db";
import { firstName, fmtTime, istClock, istDate } from "./format";
import { notifyCircle, notifyFamily, notifyMember, notifyOps, notifyOther } from "./notifications";
import { payRules } from "./pay";
import { asLevel, payFor } from "./pay-rules";
import { raiseSos } from "./sos";

export interface Gps { lat: number; lng: number }
const mapLink = (g: Gps) => `https://www.google.com/maps?q=${g.lat.toFixed(5)},${g.lng.toFixed(5)}`;

const own = async (user: User, id: string) => {
  const b = await db.booking.findUnique({ where: { id }, include: { parent: { include: { payer: true } }, companion: { include: { user: true } } } });
  if (!b) throw new HttpError(404, "Booking not found.");
  if (b.companion?.userId !== user.id) throw new HttpError(403, "That visit is not yours.");
  return b;
};

/** At the door and turned away. The position and a photo or note prove the companion came, and the family hears at once. */
export async function refusedAtDoor(user: User, id: string, d: { gps: Gps; note?: string; photoUrl?: string | null }) {
  const b = await own(user, id);
  if (b.status !== "EN_ROUTE") throw new HttpError(400, b.status === "ASSIGNED" ? "Please tap “I am on my way” first." : "This visit has already started.");
  if (b.refusedAt) throw new HttpError(400, "This is already recorded, and the family has been told.");
  if (!d.note && !d.photoUrl) throw new HttpError(400, "Please add a photo of the door, or write what happened.");
  await db.$transaction([
    db.booking.update({ where: { id: b.id }, data: { refusedAt: new Date() } }),
    db.bookingEvent.create({ data: { bookingId: b.id, companionId: b.companionId, kind: "REFUSED_AT_DOOR", byName: user.name, note: d.note || null, photoUrl: d.photoUrl, lat: d.gps.lat, lng: d.gps.lng } }),
  ]);
  const name = firstName(b.parent.fullName), text = `${user.name} is at the door, but ${name} would rather not go today.${d.note ? ` "${d.note}"` : ""} Could you speak to them now? ${user.name}: ${b.companion!.user.phone ?? "see the app"}. ${name}: ${b.parent.phone ?? "no number saved"}.`;
  await notifyFamily(b.parent, text, b.id);
  await notifyFamily(b.parent, `Three-way call: you, ${name} and ${user.name}.`, b.id, "VOICE");
  await notifyOps(`${text} Arrival recorded at ${mapLink(d.gps)}`, { parentId: b.parentId, bookingId: b.id });
  return { call: { family: b.parent.payer.phone, member: b.parent.phone } };
}

/** The family talked them round, so the visit can go ahead. */
export async function refusalSettled(user: User, id: string) {
  const b = await own(user, id);
  if (!b.refusedAt || b.status !== "EN_ROUTE") throw new HttpError(400, "There is nothing to change on this visit.");
  await db.booking.update({ where: { id: b.id }, data: { refusedAt: null } });
  await notifyFamily(b.parent, `Good news: ${firstName(b.parent.fullName)} is happy to go after all.`, b.id);
  return { ok: true };
}

/** A visit turns into an emergency. Raises an SOS, moves the visit to the emergency service level and opens the emergency papers. */
export async function escalateEmergency(user: User, id: string, reason: string, gps?: Gps) {
  const b = await own(user, id);
  if (b.status !== "IN_PROGRESS") throw new HttpError(400, "You can do this once the visit has started. Before that, please call 112 and then our ops desk.");
  const first = await db.booking.updateMany({ where: { id: b.id, escalatedAt: null }, data: { escalatedAt: new Date(), serviceType: "EMERGENCY_SUPPORT", payInr: payFor(await payRules(), "EMERGENCY_SUPPORT", asLevel(b.payLevel)) } });
  if (first.count) {
    await raiseSos(user, b.parent, `${reason}, during the ${service(b.serviceType).name.toLowerCase()} visit at ${b.hospitalOrLocation}`);
    await db.bookingEvent.create({ data: { bookingId: b.id, companionId: b.companionId, kind: "EMERGENCY", byName: user.name, note: `${reason} (was: ${service(b.serviceType).name})`, lat: gps?.lat, lng: gps?.lng } });
    if (b.parent.preferredHospital)
      await notifyOther(`${b.parent.preferredHospital} (emergency desk)`, `${b.parent.fullName}, ${b.parent.age}, may be on the way to you. ${reason}. Blood group ${b.parent.bloodGroup ?? "not recorded"}. Allergies: ${b.parent.allergies ?? "none recorded"}. With them: ${user.name}, ${b.companion!.user.phone ?? "no number"}.`, { parentId: b.parentId, bookingId: b.id });
    if (gps) await notifyOps(`P1: ${b.parent.fullName} is at ${mapLink(gps)}`, { parentId: b.parentId, bookingId: b.id });
  }
  return { vault: b.parent.emergencyConsentSigned };
}

/** The emergency papers, for the companion who is with the member right now. Every opening is written down. */
export async function emergencyVault(user: User, id: string) {
  const b = await own(user, id);
  if (!b.escalatedAt || !["IN_PROGRESS", "COMPLETED"].includes(b.status)) throw new HttpError(403, "These papers open only during an emergency on your own visit.");
  const p = b.parent;
  const facts = { bloodGroup: p.bloodGroup, allergies: p.allergies, conditions: p.chronicConditions, hospital: p.preferredHospital, contactName: p.emergencyContactName, contactPhone: p.emergencyContactPhone };
  // Blood group and allergies can save a life. The papers themselves need the consent the family signed.
  if (!p.emergencyConsentSigned) return { ...facts, consent: null, docs: [] };
  const docs = await db.emergencyVaultDoc.findMany({ where: { parentId: p.id, inEmergency: true }, orderBy: { docType: "asc" } });
  for (const d of docs) {
    const seen = await db.docEvent.findFirst({ where: { docId: d.id, action: "OPENED", byName: user.name, createdAt: { gte: b.escalatedAt } } });
    if (!seen) await db.docEvent.create({ data: { parentId: p.id, docId: d.id, title: d.title, action: "OPENED", byName: user.name } });
  }
  return { ...facts, consent: { by: p.emergencyConsentBy, at: p.emergencyConsentAt }, docs };
}

/** Runs the missed-chai ladder. Safe to call as often as you like: each step happens once a day per member. */
export async function runChaiLadder(now = new Date(), cities?: City[]) {
  const clock = istClock(now), minutes = clock.getUTCHours() * 60 + clock.getUTCMinutes(), dateKey = istDate(now);
  const out: { parentId: string; name: string; step: string }[] = [];
  if (minutes < CHAI_LADDER[0].at) return out;
  const missed = await missedChai(cities, now);
  const done = await db.chaiEscalation.findMany({ where: { dateKey, parentId: { in: missed.map((p) => p.id) } }, orderBy: { createdAt: "asc" } });
  for (const p of missed) {
    const mine = done.filter((d) => d.parentId === p.id);
    const step = nextRung(minutes, mine.map((d) => d.step), mine.length ? (now.getTime() - mine[mine.length - 1].createdAt.getTime()) / 60_000 : null);
    if (!step) continue;
    // The unique row is claimed first, so two timers can never both send the message.
    try { await db.chaiEscalation.create({ data: { parentId: p.id, dateKey, step, createdAt: now } }); } catch { continue; }
    const name = firstName(p.fullName);
    if (step === "NUDGE") await notifyMember(p, `Good morning ${name} ji! Your chai button is waiting. One tap tells the family you are well.`);
    else if (step === "OPS") await notifyOps(`${p.fullName} has not tapped the chai button by ${fmtTime(now)}. Please call ${p.phone ?? "them"}.`, { parentId: p.id });
    else {
      await notifyFamily(p, `${name} has not tapped the chai button today, and we have not reached them yet. It is often just a busy morning. You can call them, or ask us to send someone round.`);
      await notifyCircle(p, `${name} has not tapped the chai button today, and we have not reached them yet. It is often just a busy morning. Could you call them?`);
    }
    out.push({ parentId: p.id, name: p.fullName, step });
  }
  return out;
}

/** The family asks for someone to knock on the door. */
export async function welfareCheck(user: User, parentId: string) {
  const p = await assertParent(user, parentId), dateKey = istDate();
  const today = await db.chaiCheckIn.findUnique({ where: { parentId_dateKey: { parentId, dateKey } } });
  if (today?.status === "DONE") throw new HttpError(400, `${firstName(p.fullName)} checked in at ${fmtTime(today.checkedInAt!)}. All is well.`);
  const key = { parentId_dateKey_step: { parentId, dateKey, step: "WELFARE" } };
  if (await db.chaiEscalation.findUnique({ where: key })) return { repeated: true };
  await db.chaiEscalation.create({ data: { parentId, dateKey, step: "WELFARE" } });
  await notifyOps(`P1: ${user.name} asks for someone to visit ${p.fullName} now. ${p.address}. Phone ${p.phone ?? "not saved"}.`, { parentId });
  await notifyFamily(p, `We are sending someone to check on ${firstName(p.fullName)}. We will call you as soon as they are there.`);
  return { repeated: false };
}
