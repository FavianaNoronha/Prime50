import { z } from "zod";
import { body, route } from "@/lib/api";
import { CITY_KEYS } from "@/lib/catalog";
import { db } from "@/lib/db";
import { ALL_AREAS, FEATURE_KEYS } from "@/lib/features";
import { requireOwner } from "@/lib/staff";

const schema = z.object({ key: z.enum(FEATURE_KEYS as [string, ...string[]]), area: z.enum([ALL_AREAS, ...CITY_KEYS]), on: z.boolean().nullable() });

/** Turns a part of the app on or off, everywhere or in one area. Null removes the area's own setting. */
export const PATCH = route(async (req) => {
  const user = await requireOwner();
  const { key, area, on } = await body(req, schema);
  if (on === null) await db.featureSwitch.deleteMany({ where: { key, area } });
  else await db.featureSwitch.upsert({ where: { key_area: { key, area } }, create: { key, area, on, updatedBy: user.name }, update: { on, updatedBy: user.name } });
  return { ok: true };
});
