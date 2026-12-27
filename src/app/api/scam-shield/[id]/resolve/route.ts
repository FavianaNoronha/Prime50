import { z } from "zod";
import { body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { notifyFamily } from "@/lib/notifications";
import { requireStaff } from "@/lib/staff";

export const PATCH = route(async (req, { id }) => {
  await requireStaff("CUSTOMERS");
  const { note } = await body(req, z.object({ note: z.string().trim().min(3, "write what you told the member").max(500) }));
  const c = await db.scamCheckRequest.update({ where: { id }, data: { status: "RESOLVED", humanVerdictNote: note }, include: { parent: true } });
  await notifyFamily(c.parent, `Scam Shield: our team spoke to ${c.parent.fullName}. ${note}`);
  return { ok: true };
});
