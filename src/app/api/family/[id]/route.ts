import { z } from "zod";
import { assertParent } from "@/lib/access";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { db } from "@/lib/db";
import type { User } from "@prisma/client";

const on = z.boolean().optional();
const schema = z.strictObject({ seeVisits: on, seeHealth: on, seeDocuments: on, seeSpending: on, getAlerts: on });
const load = async (id: string) => {
  const link = await db.familyLink.findUnique({ where: { id } });
  if (!link) throw new HttpError(404, "That person is no longer in the circle.");
  return link;
};
const owner = (user: User, parentId: string) => assertParent(user, parentId);

export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT"), link = await load(id);
  await owner(user, link.parentId);
  await db.familyLink.update({ where: { id }, data: await body(req, schema) });
  return { ok: true };
});

/** The family removes someone, or a relative leaves by themselves. */
export const DELETE = route(async (_req, { id }) => {
  const user = await requireUser("PAYER", "PARENT"), link = await load(id);
  if (link.userId !== user.id) await owner(user, link.parentId);
  await db.familyLink.delete({ where: { id } });
  return { ok: true };
});
