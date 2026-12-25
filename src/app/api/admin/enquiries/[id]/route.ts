import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { db } from "@/lib/db";
import { removeUpload } from "@/lib/storage";

export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("ADMIN");
  const { answered } = await body(req, z.object({ answered: z.boolean() }));
  await db.enquiry.update({ where: { id }, data: answered ? { answeredAt: new Date(), answeredBy: user.name } : { answeredAt: null, answeredBy: null } });
  return { ok: true };
});

export const DELETE = route(async (_req, { id }) => {
  await requireUser("ADMIN");
  const e = await db.enquiry.delete({ where: { id } });
  if (e.cvUrl) await removeUpload(e.cvUrl);
  return { ok: true };
});
