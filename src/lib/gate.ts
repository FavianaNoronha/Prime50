import "server-only";
import { db } from "./db";
import { firstName, fmtTime } from "./format";
import { notifyFamily } from "./notifications";

const SOON_MS = 30 * 60_000, TAG = "For the gate:";
/** Gated societies ask who is coming. Half an hour before a Hyderabad visit the family gets the helper's name and number, once for each helper. */
export async function runGate(now = new Date()) {
  const list = await db.booking.findMany({
    where: { status: { in: ["ASSIGNED", "EN_ROUTE"] }, companionId: { not: null }, arrivedAt: null, scheduledAt: { gt: now, lte: new Date(now.getTime() + SOON_MS) }, parent: { city: { in: ["HYD_GACHIBOWLI", "HYD_KONDAPUR"] } } },
    include: { parent: true, companion: { include: { user: true } } },
  });
  let sent = 0;
  for (const b of list) {
    const { name, phone } = b.companion!.user, body = `${TAG} ${name}${phone ? `, ${phone}` : ""}, comes to ${firstName(b.parent.fullName)} at ${fmtTime(b.scheduledAt)}. Please approve them in MyGate, NoBrokerHood or with your security desk now. Their photo is on the visit page in the app.`;
    if (await db.notificationLog.findFirst({ where: { bookingId: b.id, body: { startsWith: `${TAG} ${name}` } } })) continue;
    await notifyFamily(b.parent, body, b.id); sent++;
  }
  return sent;
}
