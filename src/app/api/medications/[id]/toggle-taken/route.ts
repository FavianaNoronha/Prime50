import { z } from "zod";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { db } from "@/lib/db";
import { istDate } from "@/lib/format";

// The caller says which state it wants, so a double tap on a slow phone cannot flip it back.
export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT");
  const { taken } = await body(req, z.object({ taken: z.boolean() }));
  const med = await db.medication.findUnique({ where: { id } });
  if (!med) throw new HttpError(404, "Medicine not found.");
  await assertParent(user, med.parentId);
  await db.medication.update({ where: { id }, data: { takenToday: taken, takenOn: taken ? istDate() : null } });
  return { taken };
});
