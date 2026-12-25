import { requireUser, route } from "@/lib/api";
import { parentScope } from "@/lib/access";
import { db } from "@/lib/db";

export const PATCH = route(async (_req, { id }) => {
  const user = await requireUser("PAYER", "PARENT");
  await db.voiceReply.updateMany({ where: { id, heardAt: null, postcard: { parent: parentScope(user) } }, data: { heardAt: new Date() } });
  return { ok: true };
});
