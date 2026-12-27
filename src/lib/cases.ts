import "server-only";
import { randomInt } from "node:crypto";
import { z } from "zod";
import type { User } from "@prisma/client";
import { HttpError } from "./api";
import { CASE_TOPICS, HELPER_TOPICS, dueText, replyBy } from "./case-rules";
import { BRAND } from "./catalog";
import { db } from "./db";
import { firstName } from "./format";
import { notifyOps, notifyOther, notifyPayer } from "./notifications";
import { contactOf } from "./phone";
import { mayOpen, type Area } from "./staff-rules";

export const caseSchema = z.object({ topic: z.enum([...new Set([...CASE_TOPICS, ...HELPER_TOPICS])] as [string, ...string[]]), text: z.string().trim().min(5, "please write a few words").max(2000), bookingId: z.string().optional() });
export const areaOf = (role: string): Area => (role === "COMPANION" ? "HELPERS" : "CUSTOMERS");
/** Cases this member of staff may read. */
export const casesFor = (staff: User) => ({ user: { role: mayOpen(staff, "CUSTOMERS") ? (mayOpen(staff, "HELPERS") ? {} : { not: "COMPANION" as const }) : ("COMPANION" as const) } });

/** Families read it in their feed, helpers under Help. */
const tell = (u: User, text: string) => (u.role === "PAYER" ? notifyPayer(u.id, text) : notifyOther(contactOf(u), text));

/** The person with the fewest open cases in this area. Everyone gets a name, never only "our team". */
async function pickOwner(area: Area) {
  const staff = await db.user.findMany({ where: { role: "ADMIN" }, include: { _count: { select: { casesOwned: { where: { status: "OPEN" } } } } }, orderBy: { createdAt: "asc" } });
  return staff.filter((s) => mayOpen(s, area)).sort((a, b) => a._count.casesOwned - b._count.casesOwned)[0] ?? null;
}

export async function openCase(user: User, d: z.infer<typeof caseSchema>, now = new Date()) {
  let parentId: string | null = null;
  if (d.bookingId) {
    const b = await db.booking.findFirst({ where: { id: d.bookingId, OR: [{ payerId: user.id }, { parent: { userId: user.id } }, { companion: { userId: user.id } }] } });
    if (!b) throw new HttpError(404, "That visit is not on your account.");
    parentId = b.parentId;
  }
  const again = await db.supportCase.findFirst({ where: { userId: user.id, createdAt: { gt: new Date(now.getTime() - 120_000) }, messages: { some: { text: d.text } } }, include: { owner: true } });
  if (again) return again; // a double tap
  const owner = await pickOwner(areaOf(user.role)), dueAt = replyBy(now, d.topic);
  let number = "";
  do number = `C-${randomInt(100000, 999999)}`; while (await db.supportCase.findUnique({ where: { number } }));
  const c = await db.supportCase.create({ data: { number, userId: user.id, parentId, bookingId: d.bookingId, topic: d.topic, ownerId: owner?.id, dueAt, createdAt: now, messages: { create: { byName: user.name, fromDesk: false, text: d.text } } }, include: { owner: true } });
  await notifyOps(`New case ${number} from ${user.name}: ${d.topic}. ${owner ? `For ${owner.name}. ` : ""}Answer by ${dueText(dueAt)}. See Cases.`);
  return c;
}

const find = async (id: string) => {
  const c = await db.supportCase.findUnique({ where: { id }, include: { user: true } });
  if (!c) throw new HttpError(404, "That case is not here.");
  return c;
};
export async function writeToCase(user: User, id: string, text: string, now = new Date()) {
  const c = await find(id), desk = user.role === "ADMIN" && c.userId !== user.id;
  if (desk ? !mayOpen(user, areaOf(c.user.role)) : c.userId !== user.id) throw new HttpError(404, "That case is not here.");
  await db.$transaction([
    db.caseMessage.create({ data: { caseId: id, byName: user.name, fromDesk: desk, text, createdAt: now } }),
    // Writing again always opens it again, with a new promise.
    db.supportCase.update({ where: { id }, data: desk ? { status: "ANSWERED", repliedAt: now, ownerId: c.ownerId ?? user.id } : { status: "OPEN", closedAt: null, ...(c.status !== "OPEN" && { dueAt: replyBy(now, c.topic), lateAt: null }) } }),
  ]);
  if (desk) await tell(c.user, `${firstName(user.name)} from ${BRAND} answered your case ${c.number}. Open Help to read it.`);
  else if (c.status !== "OPEN") await notifyOps(`${c.user.name} wrote again on case ${c.number}. Answer by ${dueText(replyBy(now, c.topic))}.`);
}
export async function closeCase(user: User, id: string) {
  const c = await find(id);
  // Only the person who raised it decides that it is settled.
  if (c.userId !== user.id) throw new HttpError(404, "That case is not here.");
  await db.supportCase.update({ where: { id }, data: { status: "CLOSED", closedAt: new Date() } });
}
export async function handCase(staff: User, id: string, ownerId: string) {
  const c = await find(id), to = await db.user.findUnique({ where: { id: ownerId } }), area = areaOf(c.user.role);
  if (!mayOpen(staff, area)) throw new HttpError(404, "That case is not here.");
  if (!to || !mayOpen(to, area)) throw new HttpError(400, "That person cannot open this kind of case.");
  await db.supportCase.update({ where: { id }, data: { ownerId } });
}

/** Runs with the other timers. A promise we did not keep is said out loud once, to the desk and to the person. */
export async function runCases(now = new Date()) {
  const late = await db.supportCase.findMany({ where: { status: "OPEN", lateAt: null, dueAt: { lte: now } }, include: { user: true, owner: true } });
  let told = 0;
  for (const c of late) {
    if (!(await db.supportCase.updateMany({ where: { id: c.id, lateAt: null, status: "OPEN" }, data: { lateAt: now } })).count) continue;
    told++;
    await notifyOps(`LATE: case ${c.number} from ${c.user.name} was due ${dueText(c.dueAt)}.${c.owner ? ` ${c.owner.name} has it.` : ""} Please answer now.`);
    await tell(c.user, `We are late in answering your case ${c.number}, and we are sorry. Our desk has been told again.`);
  }
  return told;
}
