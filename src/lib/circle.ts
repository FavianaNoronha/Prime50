import "server-only";
import { createHash, randomInt } from "node:crypto";
import type { ParentProfile, User } from "@prisma/client";
import { parentScope } from "./access";
import { HttpError } from "./api";
import { ALL_RIGHTS, CAN_KEYS, INVITE_DAYS, MAX_CIRCLE, type CalendarItem, type Can, type Rights } from "./circle-rules";
import { service } from "./catalog";
import { db } from "./db";
import { expiry } from "./doc-rules";
import { fmtTime, istClock, istDate, istDayStart } from "./format";

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const hash = (code: string) => createHash("sha256").update(`circle:${code}`).digest("hex");

/**
 * What this person may see of this member. The payer and the member see everything. An invited relative sees only what
 * was switched on. This is separate from assertParent on purpose: every other route stays closed to relatives.
 */
export async function circleAccess(user: User, parentId: string, need?: Can): Promise<{ parent: ParentProfile; can: Rights; owner: boolean }> {
  const no = new HttpError(403, "That member is not shared with you.");
  if (user.role !== "PAYER" && user.role !== "PARENT") throw no;
  const own = await db.parentProfile.findFirst({ where: { AND: [{ id: parentId }, parentScope(user)] } });
  if (own) return { parent: own, can: ALL_RIGHTS, owner: true };
  const link = await db.familyLink.findFirst({ where: { parentId, userId: user.id, joinedAt: { not: null } }, include: { parent: true } });
  if (!link || (need && !link[need])) throw no;
  return { parent: link.parent, can: Object.fromEntries(CAN_KEYS.map((k) => [k, link[k]])) as Rights, owner: false };
}

/** Members other families have shared with this person. */
export const sharedWith = (userId: string) =>
  db.familyLink.findMany({ where: { userId, joinedAt: { not: null } }, include: { parent: { select: { id: true, fullName: true } } }, orderBy: { joinedAt: "asc" } });

export async function invite(user: User, parent: ParentProfile, d: { name: string; relation: string } & Partial<Rights>) {
  if ((await db.familyLink.count({ where: { parentId: parent.id } })) >= MAX_CIRCLE) throw new HttpError(400, `A family circle can have ${MAX_CIRCLE} people.`);
  const code = Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
  await db.familyLink.create({ data: { ...d, parentId: parent.id, invitedBy: user.name, codeHash: hash(code), codeExpires: new Date(Date.now() + INVITE_DAYS * 86400_000) } });
  return { url: `${process.env.APP_URL ?? "http://localhost:3000"}/join/${code}`, days: INVITE_DAYS };
}

export const findInvite = (code: string) =>
  db.familyLink.findFirst({ where: { codeHash: hash(code.toUpperCase()), userId: null, codeExpires: { gt: new Date() } }, include: { parent: true } });

export async function acceptInvite(user: User, code: string) {
  const link = await findInvite(code);
  if (!link) throw new HttpError(404, "This invitation has run out or was already used. Please ask for a new one.");
  if (link.parent.payerId === user.id || link.parent.userId === user.id) throw new HttpError(400, "This is your own family, so you already see everything.");
  if (await db.familyLink.findFirst({ where: { parentId: link.parentId, userId: user.id } })) throw new HttpError(409, "You are already in this family circle.");
  // Only the first person to use the code gets in.
  const won = await db.familyLink.updateMany({ where: { id: link.id, userId: null }, data: { userId: user.id, joinedAt: new Date(), codeHash: null, codeExpires: null } });
  if (!won.count) throw new HttpError(409, "This invitation was just used by someone else.");
  return { home: `/dashboard/shared/${link.parentId}` };
}

/** Visits, tasks and papers that run out over the next weeks, limited to what this person may see. */
export async function calendar(parentId: string, can: Rights, owner: boolean, days = 42): Promise<CalendarItem[]> {
  const until = istDate(istDayStart(days));
  const [visits, tasks, papers] = await Promise.all([
    can.seeVisits ? db.booking.findMany({ where: { parentId, status: { not: "CANCELLED" }, scheduledAt: { gte: istDayStart(), lt: istDayStart(days) } }, include: { companion: { include: { user: true } } } }) : [],
    db.familyTask.findMany({ where: { parentId, doneAt: null, dueOn: { gte: istDate(), lte: until } } }),
    can.seeDocuments ? db.emergencyVaultDoc.findMany({ where: { parentId, expiresOn: { not: null, gte: istDate(), lte: until } } }) : [],
  ]);
  return [
    ...visits.map((b): CalendarItem => ({ kind: "VISIT", day: istDate(b.scheduledAt), time: istClock(b.scheduledAt).toISOString().slice(11, 16), title: `${fmtTime(b.scheduledAt)} ${service(b.serviceType).name}`, detail: `${b.hospitalOrLocation}${b.companion ? `, with ${b.companion.user.name}` : ""}`, href: owner ? `/dashboard/visits/${b.id}` : undefined })),
    ...tasks.map((t): CalendarItem => ({ kind: "TASK", day: t.dueOn!, title: t.title, detail: t.who ?? undefined })),
    ...papers.filter((d) => expiry(d.expiresOn).state !== "none").map((d): CalendarItem => ({ kind: "PAPER", day: d.expiresOn!, title: `${d.title} runs out` })),
  ];
}
