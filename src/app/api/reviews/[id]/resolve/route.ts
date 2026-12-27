import { z } from "zod";
import { HttpError, body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { notifyFamily } from "@/lib/notifications";
import { requireStaff } from "@/lib/staff";

export const PATCH = route(async (req, { id }) => {
  await requireStaff("CUSTOMERS");
  const { note } = await body(req, z.object({ note: z.string().trim().min(3, "write what was done").max(500) }));
  const r = await db.visitReview.findUnique({ where: { id }, include: { parent: true } });
  if (!r) throw new HttpError(404, "Review not found.");
  await db.visitReview.update({ where: { id }, data: { opsResolvedAt: new Date(), opsNote: note } });
  if (r.requiresOpsFollowUp) await notifyFamily(r.parent, `Thank you for telling us about the last visit. ${note}`, r.bookingId);
  return { ok: true };
});
