import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { db } from "@/lib/db";
import { assertPlace, pinFields } from "@/lib/join";

/** The home pin: set, moved or taken away by the family or the member. */
export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT"), parent = await assertParent(user, id);
  const d = await body(req, z.object({ ...pinFields, lat: pinFields.lat.unwrap(), lng: pinFields.lng.unwrap() }));
  assertPlace({ city: parent.city, lat: d.lat, lng: d.lng }, false);
  await db.parentProfile.update({ where: { id }, data: { lat: d.lat, lng: d.lng, pincode: d.pincode ?? parent.pincode, pinnedAt: new Date(), pinnedBy: user.name } });
});
export const DELETE = route(async (_req, { id }) => {
  await assertParent(await requireUser("PAYER", "PARENT"), id);
  await db.parentProfile.update({ where: { id }, data: { lat: null, lng: null, pincode: null, pinnedAt: null, pinnedBy: null } });
});
