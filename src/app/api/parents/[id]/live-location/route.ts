import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { db } from "@/lib/db";

/** Whether the family may see the member on the map while a companion is with them. */
export const PATCH = route(async (req, { id }) => {
  const parent = await assertParent(await requireUser("PAYER", "PARENT"), id);
  const { on, by } = await body(req, z.object({ on: z.boolean(), by: z.string().trim().min(2, "please type the member's name").max(80) }));
  await db.parentProfile.update({ where: { id: parent.id }, data: { liveLocationAt: on ? new Date() : null, liveLocationBy: on ? by : null } });
  if (!on) await db.booking.updateMany({ where: { parentId: parent.id, status: "IN_PROGRESS" }, data: { liveLat: null, liveLng: null, liveAccuracy: null, liveAt: null } });
  return { on };
});
