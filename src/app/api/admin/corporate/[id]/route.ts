import { z } from "zod";
import { body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff";

export const PATCH = route(async (req, { id }) => {
  await requireStaff("MONEY");
  await db.corporateAccount.update({ where: { id }, data: await body(req, z.object({ isActive: z.boolean() })) });
  return { ok: true };
});
