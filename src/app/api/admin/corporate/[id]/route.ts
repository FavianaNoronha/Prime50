import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { db } from "@/lib/db";

export const PATCH = route(async (req, { id }) => {
  await requireUser("ADMIN");
  await db.corporateAccount.update({ where: { id }, data: await body(req, z.object({ isActive: z.boolean() })) });
  return { ok: true };
});
