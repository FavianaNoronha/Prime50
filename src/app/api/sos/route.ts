import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { deskIsReached, raiseSos } from "@/lib/sos";

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const d = await body(req, z.object({ parentId: z.string(), reason: z.string().trim().max(300).optional() }));
  const { alert, repeated } = await raiseSos(user, await assertParent(user, d.parentId), d.reason);
  return { id: alert.id, createdAt: alert.createdAt, repeated, reached: deskIsReached() };
});
