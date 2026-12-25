import { z } from "zod";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { circleAccess } from "@/lib/circle";
import { db } from "@/lib/db";
import type { User } from "@prisma/client";

const load = async (user: User, id: string) => {
  const t = await db.familyTask.findUnique({ where: { id } });
  if (!t) throw new HttpError(404, "That is no longer on the list.");
  await circleAccess(user, t.parentId);
  return t;
};
export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT");
  await load(user, id);
  const { done } = await body(req, z.object({ done: z.boolean() }));
  await db.familyTask.update({ where: { id }, data: { doneAt: done ? new Date() : null, doneBy: done ? user.name : null } });
  return { done };
});
export const DELETE = route(async (_req, { id }) => {
  const user = await requireUser("PAYER", "PARENT");
  await load(user, id);
  await db.familyTask.delete({ where: { id } });
  return { ok: true };
});
