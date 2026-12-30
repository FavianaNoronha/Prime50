import { z } from "zod";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { db } from "@/lib/db";
import { assertOn } from "@/lib/switches";

const schema = z.object({ optIn: z.boolean(), agreedBy: z.string().trim().max(80).optional() });

/** Only the member can say yes. Anyone in the family can switch it off, and that also deletes what was kept. */
export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT");
  const parent = await assertParent(user, id);
  const { optIn, agreedBy } = await body(req, schema);
  if (optIn) {
    await assertOn("voice_wellness", parent.city);
    const isMember = user.role === "PARENT" || parent.relation === "Self";
    if (!isMember && parent.userId) throw new HttpError(403, `${parent.fullName} has their own login, so only they can switch this on.`);
    if (!isMember && (agreedBy?.length ?? 0) < 2) throw new HttpError(400, "Please ask the member to type their name.");
    await db.parentProfile.update({ where: { id }, data: { voiceWellnessOptIn: true, voiceWellnessBy: isMember ? parent.fullName : agreedBy, voiceWellnessAt: new Date() } });
    return { optIn: true, deleted: 0 };
  }
  const [, gone] = await db.$transaction([
    db.parentProfile.update({ where: { id }, data: { voiceWellnessOptIn: false, voiceWellnessBy: null, voiceWellnessAt: null } }),
    db.voiceWellnessLog.deleteMany({ where: { parentId: id } }),
    db.memoryPostcard.updateMany({ where: { parentId: id }, data: { speechRateWpm: null, avgPauseSec: null } }),
  ]);
  return { optIn: false, deleted: gone.count };
});
