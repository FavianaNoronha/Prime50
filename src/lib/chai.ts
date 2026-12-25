import "server-only";
import type { City, ParentProfile, User } from "@prisma/client";
import { db } from "./db";
import { firstName, fmtTime, istClock, istDate } from "./format";
import { notifyFamily } from "./notifications";

/** After this hour (IST), an untouched button means our team calls to say hello. */
export const CHAI_CUTOFF_HOUR = 11;

export const todaysChai = (parentId: string) => db.chaiCheckIn.findUnique({ where: { parentId_dateKey: { parentId, dateKey: istDate() } } });

/** One row a day, however many times the button is pressed. */
export async function checkInChai(_user: User, parent: ParentProfile, moodNote?: string) {
  const before = await todaysChai(parent.id);
  const first = before?.status !== "DONE";
  const at = first ? new Date() : before!.checkedInAt!;
  const row = await db.chaiCheckIn.upsert({
    where: { parentId_dateKey: { parentId: parent.id, dateKey: istDate() } },
    create: { parentId: parent.id, dateKey: istDate(), checkedInAt: at, moodNote: moodNote || null },
    update: { status: "DONE", checkedInAt: at, ...(moodNote && { moodNote }) },
  });
  if (first || (moodNote && moodNote !== before?.moodNote))
    await notifyFamily(parent, first ? `☕ ${firstName(parent.fullName)} is having chai. All good at ${fmtTime(at)}.${moodNote ? ` "${moodNote}"` : ""}` : `${firstName(parent.fullName)} says: "${moodNote}"`);
  return { row, repeated: !first };
}

/** Members who normally check in, but have not today. Someone who has never used the button is not chased. */
export async function missedChai(cities?: City[], now = new Date()) {
  if (istClock(now).getUTCHours() < CHAI_CUTOFF_HOUR) return [];
  const today = istDate(now);
  return db.parentProfile.findMany({
    where: { city: cities && { in: cities }, chaiCheckIns: { some: { dateKey: { gte: istDate(new Date(now.getTime() - 14 * 86400_000)), lt: today } }, none: { dateKey: today } } },
    orderBy: { fullName: "asc" },
  });
}
