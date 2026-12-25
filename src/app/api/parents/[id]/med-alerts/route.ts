import { z } from "zod";
import { assertParent } from "@/lib/access";
import { body, requireUser, route } from "@/lib/api";
import { db } from "@/lib/db";

export const PATCH = route(async (req, { id }) => {
  const parent = await assertParent(await requireUser("PAYER", "PARENT"), id);
  const { on } = await body(req, z.object({ on: z.boolean() }));
  await db.parentProfile.update({ where: { id: parent.id }, data: { medAlertsAt: on ? new Date() : null } });
  return { on };
});
