import { z } from "zod";
import { bodyWithFiles, requireUser, route } from "@/lib/api";
import { db } from "@/lib/db";
import { refusalSettled, refusedAtDoor } from "@/lib/escalation-engine";
import { gpsSchema } from "@/lib/gps";
import { saveUpload } from "@/lib/storage";

const schema = z.object({ gps: gpsSchema, note: z.string().trim().max(500).optional() });

/** The companion is at the door and the member does not want to go. */
export const POST = route(async (req, { id }) => {
  const user = await requireUser("COMPANION");
  const { data, file } = await bodyWithFiles(req, schema);
  const photo = file("photo");
  // Checked before anything is stored, so nobody can upload to a visit that is not theirs.
  const theirs = photo && (await db.booking.findFirst({ where: { id, companion: { userId: user.id }, status: "EN_ROUTE" } }));
  return refusedAtDoor(user, id, { ...data, photoUrl: theirs ? await saveUpload(photo, "image") : null });
});

export const DELETE = route(async (_req, { id }) => refusalSettled(await requireUser("COMPANION"), id));
