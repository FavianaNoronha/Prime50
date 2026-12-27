import { BRAND } from "@/lib/catalog";
import "server-only";
import { after } from "next/server";
import type { ParentProfile, WhatsappLink } from "@prisma/client";
import { db } from "./db";
import { deliver, whatsappLive } from "./whatsapp";
import { contactOf } from "./phone";

// Every message is written to NotificationLog and shown in the app. With a WhatsApp account connected it is
// also sent to phones, but only to phones their owner has linked. See "Connect WhatsApp" in the README.
type Extra = { parentId?: string; bookingId?: string; channel?: "WHATSAPP" | "VOICE" };
type Phone = Pick<WhatsappLink, "phone" | "lastInboundAt"> | null | undefined;
const linked = { phone: { not: null } };

async function send(data: { recipient: string; body: string; userId?: string } & Extra, phone: Phone, wait = false) {
  const to = whatsappLive() && data.channel !== "VOICE" ? phone?.phone : null;
  const log = await db.notificationLog.create({ data: { ...data, status: to ? "QUEUED" : "SIMULATED" } });
  // An emergency waits for the answer, so the screen never claims more than happened.
  if (to && wait) return { ...log, status: (await deliver(log.id, to, data.body, phone!.lastInboundAt, 5000)) ? "SENT" : "FAILED" };
  if (to) {
    const job = () => deliver(log.id, to, data.body, phone!.lastInboundAt);
    // Sent once the page has its answer, so nobody waits for WhatsApp. Outside a request it simply runs.
    try { after(job); } catch { void job(); }
  }
  return log;
}

/** To the person who pays. It also appears in the family's feed. */
export async function notifyFamily(parent: Pick<ParentProfile, "id" | "payerId">, body: string, bookingId?: string, channel?: Extra["channel"]) {
  const payer = await db.user.findUniqueOrThrow({ where: { id: parent.payerId }, include: { whatsappLinks: { where: { ...linked, parentId: null }, take: 1 } } });
  return send({ userId: payer.id, parentId: parent.id, bookingId, recipient: contactOf(payer), body, channel }, payer.whatsappLinks[0]);
}

/** To the person who pays, about their account and not one member. */
export async function notifyPayer(userId: string, body: string) {
  const payer = await db.user.findUniqueOrThrow({ where: { id: userId }, include: { whatsappLinks: { where: { ...linked, parentId: null }, take: 1 } } });
  return send({ userId, recipient: contactOf(payer), body }, payer.whatsappLinks[0]);
}

/** Safety alerts to relatives in the family circle who are allowed them. `also` asks for a second permission when the words need it. */
export async function notifyCircle(parent: Pick<ParentProfile, "id">, body: string, also?: "seeHealth") {
  const links = await db.familyLink.findMany({ where: { parentId: parent.id, joinedAt: { not: null }, getAlerts: true, ...(also && { [also]: true }) }, include: { user: { include: { whatsappLinks: { where: { ...linked, parentId: null }, take: 1 } } } } });
  for (const { user } of links) if (user) await send({ userId: user.id, parentId: parent.id, recipient: contactOf(user), body }, user.whatsappLinks[0]);
}

/** To the member themself. */
export async function notifyMember(parent: ParentProfile, body: string, extra: Extra = {}) {
  const phone = await db.whatsappLink.findFirst({ where: { ...linked, parentId: parent.id } });
  return send({ recipient: parent.phone ?? parent.fullName, body, parentId: parent.id, ...extra }, phone);
}

/** To anyone else by phone or email: a companion, an emergency contact, a hospital desk. */
export async function notifyOther(recipient: string, body: string, extra: Extra = {}) {
  const phone = await db.whatsappLink.findFirst({ where: { ...linked, parentId: null, user: { OR: [{ phone: recipient }, { email: recipient }] } } });
  return send({ recipient, body, ...extra }, phone);
}

/** To our own desk. OPS_WHATSAPP is the desk's number with its country code, once there is one. */
export const notifyOps = (body: string, extra: Extra = {}, wait = false) =>
  send({ recipient: `${BRAND} Ops Desk`, body, ...extra }, process.env.OPS_WHATSAPP ? { phone: process.env.OPS_WHATSAPP.replace(/\D/g, ""), lastInboundAt: null } : null, wait);
