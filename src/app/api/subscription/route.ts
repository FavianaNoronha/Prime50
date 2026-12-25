import { HttpError, requireUser, route } from "@/lib/api";
import { activePlan } from "@/lib/bookings";
import { db } from "@/lib/db";

export const DELETE = route(async () => {
  const user = await requireUser("PAYER");
  const sub = await activePlan(user.id);
  if (!sub) throw new HttpError(404, "There is no active plan.");
  await db.subscription.update({ where: { id: sub.id }, data: { status: "CANCELLED" } });
  return { ok: true };
});
