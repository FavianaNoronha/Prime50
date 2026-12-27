import { HttpError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { money } from "@/lib/format";
import { notifyFamily } from "@/lib/notifications";
import { requireStaff } from "@/lib/staff";

/** Ops has sent the money back through the payment provider and ticks it off. */
export const PATCH = route(async (_req, { id }) => {
  await requireStaff("MONEY");
  const b = await db.booking.findUnique({ where: { id }, include: { parent: true } });
  const done = await db.booking.updateMany({ where: { id, paymentStatus: "REFUND_DUE" }, data: { paymentStatus: "REFUNDED" } });
  if (!b || !done.count) throw new HttpError(400, "There is no refund waiting for this visit.");
  await notifyFamily(b.parent, `Your refund of ${money(b.refundAmount, b.currency)} is on its way. Banks usually take a few working days.`, b.id);
  return { ok: true };
});
