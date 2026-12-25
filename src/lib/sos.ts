import "server-only";
import type { ParentProfile, User } from "@prisma/client";
import { db } from "./db";
import { notifyCircle, notifyFamily, notifyOps, notifyOther } from "./notifications";
import { whatsappLive } from "./whatsapp";

/** Whether an alert reaches the desk's phone, and not only its screen. */
export const deskIsReached = () => whatsappLive() && !!process.env.OPS_WHATSAPP;

export async function raiseSos(user: User, parent: ParentProfile, reason?: string) {
  // A second press while one alert is open must not create a second incident.
  const open = await db.sosAlert.findFirst({ where: { parentId: parent.id, status: "OPEN" } });
  if (open) return { alert: open, repeated: true };
  const alert = await db.sosAlert.create({ data: { parentId: parent.id, triggeredBy: user.name, notes: reason || null } });
  const text = `EMERGENCY: ${parent.fullName} pressed SOS${reason ? ` (${reason})` : ""}. Address: ${parent.address}. Blood group ${parent.bloodGroup ?? "not recorded"}. Allergies: ${parent.allergies ?? "none recorded"}.`;
  await notifyFamily(parent, text);
  // Relatives may not have been given health details, so theirs has none.
  await notifyCircle(parent, `EMERGENCY: ${parent.fullName} pressed SOS. Our emergency desk and the family have been told. Please call the family now.`);
  await notifyOps(text, { parentId: parent.id });
  if (parent.emergencyContactPhone) await notifyOther(parent.emergencyContactPhone, text, { parentId: parent.id });
  const next = await db.booking.findFirst({
    where: { parentId: parent.id, status: { in: ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS"] } },
    include: { companion: { include: { user: true } } }, orderBy: { scheduledAt: "asc" },
  });
  if (next?.companion) await notifyOther(next.companion.user.phone ?? next.companion.user.email, text, { parentId: parent.id, bookingId: next.id });
  return { alert, repeated: false };
}
