import "server-only";
import { BRAND, SLOTS, SLOT_LABEL } from "./catalog";
import { db } from "./db";
import { firstName, fromIst, istClock, istDate } from "./format";
import { MED_LADDER, medStep } from "./med-ladder";
import { notifyCircle, notifyFamily, notifyMember } from "./notifications";

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Follows up medicines that were not ticked, for families who switched this on. Each step goes once a day. */
export async function runMedAlerts(now = new Date()) {
  const clock = istClock(now), minutes = clock.getUTCHours() * 60 + clock.getUTCMinutes(), dateKey = istDate(now);
  const out: { parentId: string; slot: string; step: string }[] = [];
  if (minutes < MED_LADDER.MORNING.remind) return out;
  const parents = await db.parentProfile.findMany({ where: { medAlertsAt: { not: null } }, include: { medications: { where: { isActive: true } }, medReminders: { where: { dateKey } } } });
  for (const p of parents) for (const slot of SLOTS) {
    const step = medStep(minutes, slot, p.medReminders.filter((r) => r.slot === slot).map((r) => r.step));
    if (!step) continue;
    const from = fromIst(dateKey, hhmm(MED_LADDER[slot].remind));
    // A medicine added later in the day was never due this morning.
    const left = p.medications.filter((m) => m.scheduleSlot === slot && !(m.takenToday && m.takenOn === dateKey) && m.supplyAsOf < from);
    if (!left.length || p.medAlertsAt! > from) continue;
    // The unique row is claimed first, so two timers can never both send the message.
    try { await db.medReminder.create({ data: { parentId: p.id, dateKey, slot, step, createdAt: now } }); } catch { continue; }
    const name = firstName(p.fullName), when = SLOT_LABEL[slot].toLowerCase(), names = [...new Set(left.map((m) => m.name))].join(", ");
    if (step === "MEMBER") await notifyMember(p, `${name} ji, have you had your ${when} medicines? ${names}. If yes, please tap "I took this" in ${BRAND}.`);
    else {
      const body = `${name} has not ticked off the ${when} medicines yet: ${names}. They may have taken them and forgotten to tap, so a quick call helps. Please do not suggest a double dose. Ask the doctor or pharmacist if one was missed.`;
      await notifyFamily(p, body);
      await notifyCircle(p, body, "seeHealth");
    }
    out.push({ parentId: p.id, slot, step });
  }
  return out;
}
