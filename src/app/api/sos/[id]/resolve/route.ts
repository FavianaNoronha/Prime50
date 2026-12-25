import { z } from "zod";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { db } from "@/lib/db";
import { notifyFamily } from "@/lib/notifications";

export const PATCH = route(async (req, { id }) => {
  await requireUser("ADMIN");
  const { note } = await body(req, z.object({ note: z.string().trim().min(3, "write how it ended").max(500) }));
  const a = await db.sosAlert.findUnique({ where: { id }, include: { parent: true } });
  if (!a) throw new HttpError(404, "Alert not found.");
  await db.sosAlert.update({ where: { id }, data: { status: "RESOLVED", resolvedAt: new Date(), notes: [a.notes, `Outcome: ${note}`].filter(Boolean).join(". ") } });
  await notifyFamily(a.parent, `SOS closed for ${a.parent.fullName}. ${note}`);
  return { ok: true };
});
