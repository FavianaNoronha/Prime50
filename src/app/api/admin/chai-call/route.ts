import { z } from "zod";
import { HttpError, body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { firstName, istDate } from "@/lib/format";
import { notifyFamily } from "@/lib/notifications";
import { requireStaff } from "@/lib/staff";

/** Ops phoned someone whose chai button was untouched, and writes down how they are. */
export const POST = route(async (req) => {
  await requireStaff("CUSTOMERS");
  const d = await body(req, z.object({ parentId: z.string(), note: z.string().trim().min(3, "write how they are").max(300) }));
  const parent = await db.parentProfile.findUnique({ where: { id: d.parentId } });
  if (!parent) throw new HttpError(404, "Member not found.");
  const key = { parentId: parent.id, dateKey: istDate() };
  const had = await db.chaiCheckIn.findUnique({ where: { parentId_dateKey: key } });
  if (had?.status === "DONE") throw new HttpError(400, `${firstName(parent.fullName)} has just checked in.`);
  await db.chaiCheckIn.upsert({ where: { parentId_dateKey: key }, create: { ...key, status: "CALLED", opsNote: d.note }, update: { opsNote: d.note } });
  await notifyFamily(parent, `We called ${firstName(parent.fullName)} to say good morning. ${d.note}`);
  return { ok: true };
});
