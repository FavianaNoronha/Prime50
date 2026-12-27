import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { gpsSchema } from "@/lib/gps";
import { raiseSos } from "@/lib/sos";

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const d = await body(req, z.object({ parentId: z.string(), reason: z.string().trim().max(300).optional(), at: gpsSchema.extend({ accuracy: z.number().min(0).max(1_000_000).optional() }).optional() }));
  const { alert, repeated, reached } = await raiseSos(user, await assertParent(user, d.parentId), d.reason, d.at);
  return { id: alert.id, createdAt: alert.createdAt, repeated, reached };
});
