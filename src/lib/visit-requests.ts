import "server-only";
import type { ServiceType, User } from "@prisma/client";
import { assertParent } from "./access";
import { HttpError } from "./api";
import { visitTimeProblem } from "./booking-rules";
import { service } from "./catalog";
import { db } from "./db";
import { firstName, fmtDateTime } from "./format";
import { notifyFamily, notifyMember } from "./notifications";
import { assertOffered } from "./switches";

const MAX_OPEN = 5;

/** A member asks for a visit that the plan does not cover. Nothing is booked or charged until the family says yes. */
export async function askFamily(user: User, r: { parentId: string; serviceType: ServiceType; scheduledAt: Date; place: string; notes?: string }) {
  const parent = await assertParent(user, r.parentId);
  const problem = visitTimeProblem(r.serviceType, r.scheduledAt);
  if (problem) throw new HttpError(400, problem);
  await assertOffered(r.serviceType, parent.city);
  const open = await db.visitRequest.findMany({ where: { parentId: parent.id, answer: null, scheduledAt: { gt: new Date() } } });
  const same = open.find((o) => o.serviceType === r.serviceType && +o.scheduledAt === +r.scheduledAt);
  if (same) return same; // two taps ask once
  if (open.length >= MAX_OPEN) throw new HttpError(400, "Your family has not answered your earlier requests yet. Please give them a call.");
  const row = await db.visitRequest.create({ data: { ...r, notes: r.notes || null } });
  await notifyFamily(parent, `${firstName(parent.fullName)} would like a visit: ${service(r.serviceType).name}, ${fmtDateTime(r.scheduledAt)}, ${r.place}. It is not covered by the plan. Please say yes or no in the app.`);
  return row;
}

/** Only the person who pays answers. With a booking id the answer is yes. */
export async function answerRequest(user: User, id: string, parentId?: string, bookingId?: string) {
  if (user.role !== "PAYER") throw new HttpError(403, "Only the person who pays can answer this.");
  const row = await db.visitRequest.findUnique({ where: { id }, include: { parent: true } });
  if (!row || (parentId && row.parentId !== parentId)) throw new HttpError(404, "That request was not found.");
  await assertParent(user, row.parentId);
  const done = await db.visitRequest.updateMany({ where: { id, answer: null }, data: { answer: bookingId ? "BOOKED" : "NO", answeredBy: user.name, answeredAt: new Date(), bookingId } });
  if (!done.count) { if (bookingId) return; throw new HttpError(409, "This was already answered."); }
  await notifyMember(row.parent, bookingId ? `${firstName(user.name)} said yes. Your visit is booked: ${service(row.serviceType).name}, ${fmtDateTime(row.scheduledAt)}.` : `${firstName(user.name)} said not now to the visit on ${fmtDateTime(row.scheduledAt)}. You can call them to talk about it.`);
}
