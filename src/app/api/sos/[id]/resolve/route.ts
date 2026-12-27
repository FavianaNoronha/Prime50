import { z } from "zod";
import { HttpError, body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { notifyFamily } from "@/lib/notifications";
import { requireStaff } from "@/lib/staff";

export const PATCH = route(async (req, { id }) => {
  await requireStaff("CUSTOMERS");
  const { note } = await body(req, z.object({ note: z.string().trim().min(3, "write how it ended").max(500) }));
  const a = await db.sosAlert.findUnique({ where: { id }, include: { parent: true } });
  if (!a) throw new HttpError(404, "Alert not found.");
  const done = await db.sosAlert.updateMany({ where: { id, status: "OPEN" }, data: { status: "RESOLVED", resolvedAt: new Date(), lat: null, lng: null, accuracy: null, locatedAt: null, notes: [a.notes, `Outcome: ${note}`].filter(Boolean).join(". ") } });
  if (!done.count) throw new HttpError(409, "This alert is already closed.");
  await notifyFamily(a.parent, `SOS closed for ${a.parent.fullName}. ${note}`);
  return { ok: true };
});
