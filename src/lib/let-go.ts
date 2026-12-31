import "server-only";
import type { Booking, ParentProfile } from "@prisma/client";
import { BRAND } from "./catalog";
import { db } from "./db";
import { firstName, fmtDateTime } from "./format";
import { notifyFamily } from "./notifications";

/** A helper is away. The visit goes back to the queue, the next person is found, and the family hears about it. No mark against the helper. */
export async function letGo(b: Booking & { parent: ParentProfile }, helper: string) {
  const done = await db.booking.updateMany({ where: { id: b.id, status: "ASSIGNED", companionId: b.companionId }, data: { companionId: null, status: "PENDING", assignedAt: null, etaAt: null, helperNote: null, payInr: null, travelInr: null, payLevel: null } });
  if (!done.count) return;
  await db.bookingEvent.create({ data: { bookingId: b.id, companionId: b.companionId, kind: "LEAVE", byName: BRAND, note: `${helper} is away that day.` } });
  await notifyFamily(b.parent, `${helper} is away on ${fmtDateTime(b.scheduledAt)}. The visit for ${firstName(b.parent.fullName)} still goes ahead, and we are choosing someone else. We will tell you who is coming.`, b.id);
  // Loaded here because offers, dispatch and helper all lean on each other.
  if (b.scheduledAt.getTime() - Date.now() < 86400_000) await (await import("./dispatch-engine")).dispatchBackup(b.id);
  else await (await import("./offers")).offerNext(b.id);
}
