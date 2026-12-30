import { z } from "zod";
import { HttpError, bodyWithFiles, rateLimit, requireUser, route } from "@/lib/api";
import { parentScope } from "@/lib/access";
import { db } from "@/lib/db";
import { saveUpload } from "@/lib/storage";
import { assertOn } from "@/lib/switches";

/** The family answers a postcard. It plays in the member's next morning bulletin. */
export const POST = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT");
  rateLimit(`reply:${user.id}`, 10, 60_000);
  const card = await db.memoryPostcard.findFirst({ where: { id, parent: parentScope(user) }, include: { parent: { select: { city: true } } } });
  if (!card) throw new HttpError(403, "That postcard is not on your account.");
  await assertOn("yaadein", card.parent.city);
  const { data: d, file } = await bodyWithFiles(req, z.object({ text: z.string().trim().max(600).optional() }));
  const audio = file("audio");
  if (!audio && !d.text) throw new HttpError(400, "Please record or write a reply first.");
  return { reply: await db.voiceReply.create({ data: { postcardId: id, fromName: user.name, text: d.text || null, audioUrl: audio ? await saveUpload(audio, "audio") : null } }) };
});
