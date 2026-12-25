import { HttpError, requireUser, route } from "@/lib/api";
import { parentScope } from "@/lib/access";
import { db } from "@/lib/db";
import { removeUpload } from "@/lib/storage";

/** Removes a postcard, its replies and their recordings for good. */
export const DELETE = route(async (_req, { id }) => {
  const user = await requireUser("PAYER", "PARENT");
  const card = await db.memoryPostcard.findFirst({ where: { id, parent: parentScope(user) }, include: { replies: true } });
  if (!card) throw new HttpError(403, "That postcard is not on your account.");
  await db.memoryPostcard.delete({ where: { id } });
  await Promise.all([card.audioUrl, card.photoUrl, ...card.replies.map((r) => r.audioUrl)].map((u) => u && removeUpload(u)));
  return { ok: true };
});
