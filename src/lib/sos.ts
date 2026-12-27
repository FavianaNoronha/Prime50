import "server-only";
import type { ParentProfile, SosAlert, User } from "@prisma/client";
import { HttpError } from "./api";
import { db } from "./db";
import { firstName, fmtTime } from "./format";
import { policeOk } from "./work-rules";
import { notifyCircle, notifyFamily, notifyOps, notifyOther } from "./notifications";
import { SAME_PRESS_MS, familyHears, sosNudge, waited } from "./sos-rules";
import { contactOf } from "./phone";
import { mapLink, pointOf, wayLink, type Point } from "./zones";

/** Tells the desk and waits for the answer from WhatsApp, so nobody is told the desk was reached when it was not. */
async function tellDesk(alertId: string, text: string, parentId: string) {
  const log = await notifyOps(text, { parentId }, true);
  if (log.status === "SENT") await db.sosAlert.update({ where: { id: alertId }, data: { deskToldAt: new Date() } });
  return log.status === "SENT";
}

export interface Spot { lat: number; lng: number; accuracy?: number }
/** Only a phone in the member's own hands says where they are. A daughter pressing in another city must not send help to herself. */
const spotOf = (user: User, parent: ParentProfile, at?: Spot) => (at && (user.role === "PARENT" || parent.relation === "Self") ? { lat: at.lat, lng: at.lng, accuracy: at.accuracy ?? null, locatedAt: new Date() } : null);

export async function raiseSos(user: User, parent: ParentProfile, reason?: string, at?: Spot) {
  const spot = spotOf(user, parent, at);
  const open = await db.sosAlert.findFirst({ where: { parentId: parent.id, status: "OPEN" }, orderBy: { createdAt: "desc" } });
  // The same press, sent twice because the signal was weak.
  if (open && Date.now() - open.pressedAt.getTime() < SAME_PRESS_MS) {
    // The phone often finds its position a few seconds after the alert has gone, and sends it here.
    if (spot) await db.sosAlert.updateMany({ where: { id: open.id, status: "OPEN" }, data: spot });
    return { alert: open, repeated: true, reached: !!open.deskToldAt };
  }
  // An alert someone forgot to close must never swallow a new call for help, so pressing again starts it over.
  const alert = open
    ? await db.sosAlert.update({ where: { id: open.id }, data: { pressedAt: new Date(), ackAt: null, ackBy: null, deskToldAt: null, nudges: 0, triggeredBy: user.name, ...(spot ?? { lat: null, lng: null, accuracy: null, locatedAt: null }), notes: [open.notes, reason].filter(Boolean).join(". ") || null } })
    : await db.sosAlert.create({ data: { parentId: parent.id, triggeredBy: user.name, notes: reason || null, ...spot } });
  const place = spot && (spot.accuracy ?? 0) <= 500 ? { at: spot, what: "Where the phone is" } : pointOf(parent) ? { at: pointOf(parent)!, what: "Home on the map" } : null;
  const pressed = `pressed SOS${open ? " again" : ""}`;
  const text = `EMERGENCY: ${parent.fullName} ${pressed}${reason ? ` (${reason})` : ""}. Address: ${parent.address}.${place ? ` ${place.what}: ${mapLink(place.at)} .` : ""} Blood group ${parent.bloodGroup ?? "not recorded"}. Allergies: ${parent.allergies ?? "none recorded"}.`;
  await notifyFamily(parent, text);
  // Relatives may not have been given health details, so theirs has none.
  await notifyCircle(parent, `EMERGENCY: ${parent.fullName} ${pressed}. Please call the family now.`);
  if (parent.emergencyContactPhone) await notifyOther(parent.emergencyContactPhone, text, { parentId: parent.id });
  const next = await db.booking.findFirst({
    where: { parentId: parent.id, status: { in: ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS"] } },
    include: { companion: { include: { user: true } } }, orderBy: { scheduledAt: "asc" },
  });
  if (next?.companion) await notifyOther(contactOf(next.companion.user), text, { parentId: parent.id, bookingId: next.id });
  return { alert, repeated: false, reached: await tellDesk(alert.id, text, parent.id) };
}

/** Someone at the desk says "I have this". The reminders stop, and the member and family see it. */
export async function answerSos(user: User, id: string) {
  const got = await db.sosAlert.updateMany({ where: { id, status: "OPEN", ackAt: null }, data: { ackAt: new Date(), ackBy: user.name } });
  const a = await db.sosAlert.findUnique({ where: { id }, include: { parent: true } });
  if (!a) throw new HttpError(404, "Alert not found.");
  if (!got.count) throw new HttpError(409, a.status === "OPEN" ? `${a.ackBy} is already dealing with this.` : "This alert is already closed.");
  const text = `${user.name} at our emergency desk has seen the SOS for ${a.parent.fullName} and is dealing with it.`;
  await notifyFamily(a.parent, text);
  await notifyCircle(a.parent, text);
  return a;
}

/** The desk asks a helper nearby to go. Medicines and conditions go with it only when the emergency consent is signed. */
export async function sendHelper(user: User, id: string, companionId: string, at: Point | null) {
  const [a, c] = await Promise.all([db.sosAlert.findUnique({ where: { id }, include: { parent: true } }), db.companionProfile.findUnique({ where: { id: companionId }, include: { user: true } })]);
  if (!a || a.status !== "OPEN") throw new HttpError(409, "This alert is already closed.");
  if (!c || !c.isActive || !c.aadhaarVerified || !policeOk(c)) throw new HttpError(400, "Only active helpers with current checks can be sent.");
  const p = a.parent, to = at ?? pointOf(p);
  if (await db.companionPreference.findFirst({ where: { parentId: p.id, companionId, preference: "DO_NOT_MATCH" } })) throw new HttpError(400, "This family has asked for someone else.");
  const meds = p.emergencyConsentSigned ? await db.medication.findMany({ where: { parentId: p.id, isActive: true }, orderBy: { name: "asc" } }) : [];
  const health = p.emergencyConsentSigned ? ` Conditions: ${p.chronicConditions ?? "none recorded"}. Medicines: ${[...new Set(meds.map((m) => `${m.name} ${m.dosage}`))].join(", ") || "none recorded"}.` : "";
  await notifyOther(contactOf(c.user), `EMERGENCY: please go to ${p.fullName} now, and call our desk when you arrive. Address: ${p.address}.${to ? ` Way there: ${wayLink(to)} .` : ""} Phone ${p.phone ?? "not saved"}. Blood group ${p.bloodGroup ?? "not recorded"}. Allergies: ${p.allergies ?? "none recorded"}.${health}`, { parentId: p.id });
  await db.sosAlert.update({ where: { id }, data: { notes: [a.notes, `${user.name} asked ${c.user.name} to go at ${fmtTime(new Date())}`].filter(Boolean).join(". ") } });
  await notifyFamily(p, `We have asked ${c.user.name} to go to ${firstName(p.fullName)} now. The one-page summary for the doctor is on your Health page. Please have it ready for the hospital.`);
}

/** What the person who pressed sees on their screen. */
export const sosState = (a: SosAlert, now = new Date()) => ({ open: a.status === "OPEN", answered: !!a.ackAt, reached: !!a.deskToldAt, waited: waited(a.pressedAt, now) });

/** Every minute: an SOS nobody at the desk has answered is raised again, and the family is told the truth about it. */
export async function runSos(now = new Date()) {
  const open = await db.sosAlert.findMany({ where: { status: "OPEN", ackAt: null }, include: { parent: true } });
  const out: { id: string; nudge: number }[] = [];
  for (const a of open) {
    const due = sosNudge(a.pressedAt, a.nudges, now);
    if (due === null) continue;
    // Claimed first, so two timers can never both send it.
    const mine = await db.sosAlert.updateMany({ where: { id: a.id, status: "OPEN", ackAt: null, nudges: a.nudges }, data: { nudges: due } });
    if (!mine.count) continue;
    const p = a.parent, mins = waited(a.pressedAt, now), name = firstName(p.fullName);
    if (familyHears(a.nudges, due)) {
      const text = `EMERGENCY: nobody at our desk has answered ${p.fullName}'s SOS yet, after ${mins} minutes. Please call ${name}${p.phone ? ` on ${p.phone}` : ""} now. If you cannot reach them, call 112.`;
      await notifyFamily(p, text);
      await notifyCircle(p, text);
      if (p.emergencyContactPhone) await notifyOther(p.emergencyContactPhone, text, { parentId: p.id });
    }
    await tellDesk(a.id, `EMERGENCY, NOT ANSWERED for ${mins} minutes: ${p.fullName}, ${p.phone ?? "no phone saved"}. Address: ${p.address}. Open Alerts and press "I am on it".`, p.id);
    out.push({ id: a.id, nudge: due });
  }
  return out;
}
