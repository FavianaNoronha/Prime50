import "server-only";
import type { ParentProfile } from "@prisma/client";
import { db } from "./db";

// Every message is written to NotificationLog and shown in the "WhatsApp updates" feed.
// Nothing is delivered to a phone yet. To go live, send through the WhatsApp Business API
// here and store the provider's status instead of SIMULATED.
export const DELIVERY_IS_LIVE = false;

export async function notifyFamily(parent: Pick<ParentProfile, "id" | "payerId">, body: string, bookingId?: string) {
  const payer = await db.user.findUniqueOrThrow({ where: { id: parent.payerId } });
  return db.notificationLog.create({
    data: { userId: payer.id, parentId: parent.id, bookingId, recipient: payer.phone ?? payer.email, body },
  });
}

export const notifyOther = (recipient: string, body: string, extra: { parentId?: string; bookingId?: string } = {}) =>
  db.notificationLog.create({ data: { recipient, body, ...extra } });
