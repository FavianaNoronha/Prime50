import { z } from "zod";
import { HttpError, body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/staff";
import { AREA_KEYS } from "@/lib/staff-rules";

export const PATCH = route(async (req, { id }) => {
  const me = await requireOwner(), { areas } = await body(req, z.object({ areas: z.array(z.enum(AREA_KEYS)).min(1, "please choose at least one") }));
  if (id === me.id) throw new HttpError(400, "You cannot change your own access. Ask another person with access to everything.");
  const done = await db.user.updateMany({ where: { id, role: "ADMIN" }, data: { staffAreas: areas.length === AREA_KEYS.length ? null : AREA_KEYS.filter((a) => areas.includes(a)).join(",") } });
  if (!done.count) throw new HttpError(404, "That person is not on the desk team.");
});
