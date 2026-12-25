import { z } from "zod";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { db } from "@/lib/db";
import { parseJson } from "@/lib/format";

export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("COMPANION");
  const { index, done } = await body(req, z.object({ index: z.number().int().min(0), done: z.boolean() }));
  const b = await db.booking.findFirst({ where: { id, companion: { userId: user.id }, status: { in: ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS", "COMPLETED"] } } });
  if (!b) throw new HttpError(404, "Visit not found.");
  const items = parseJson<{ label: string; done: boolean }[]>(b.checklistJson, []);
  if (!items[index]) throw new HttpError(400, "That item is not on the list.");
  items[index].done = done;
  await db.booking.update({ where: { id }, data: { checklistJson: JSON.stringify(items) } });
  return { items };
});
