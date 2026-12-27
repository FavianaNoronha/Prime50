import "server-only";
import type { ParentProfile, SosAlert, User } from "@prisma/client";
import { HttpError } from "./api";
import { db } from "./db";
import { firstName } from "./format";
import { notifyCircle, notifyFamily, notifyOps, notifyOther } from "./notifications";
import { SAME_PRESS_MS, familyHears, sosNudge, waited } from "./sos-rules";
import { contactOf } from "./phone";

/** Tells the desk and waits for the answer from WhatsApp, so nobody is told the desk was reached when it was not. */
async function tellDesk(alertId: string, text: string, parentId: string) {
  const log = await notifyOps(text, { parentId }, true);
  if (log.status === "SENT") await db.sosAlert.update({ where: { id: alertId }, data: { deskToldAt: new Date() } });
  return log.status === "SENT";
}

export async function raiseSos(user: User, parent: ParentProfile, reason?: string) {
  const open = await db.sosAlert.findFirst({ where: { parentId: parent.id, status: "OPEN" }, orderBy: { createdAt: "desc" } });
  // The same press, sent twice because the signal was weak.
  if (open && Date.now() - open.pressedAt.getTime() < SAME_PRESS_MS) return { alert: open, repeated: true, reached: !!open.deskToldAt };
  // An alert someone forgot to close must never swallow a new call for help, so pressing again starts it over.
  const alert = open
    ? await db.sosAlert.update({ where: { id: open.id }, data: { pressedAt: new Date(), ackAt: null, ackBy: null, deskToldAt: null, nudges: 0, triggeredBy: user.name, notes: [open.notes, reason].filter(Boolean).join(". ") || null } })
    : await db.sosAlert.create({ data: { parentId: parent.id, triggeredBy: user.name, notes: reason || null } });
  const pressed = `pressed SOS${open ? " again" : ""}`;
  const text = `EMERGENCY: ${parent.fullName} ${pressed}${reason ? ` (${reason})` : ""}. Address: ${parent.address}. Blood group ${parent.bloodGroup ?? "not recorded"}. Allergies: ${parent.allergies ?? "none recorded"}.`;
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
