import { z } from "zod";
import { body, rateLimit, requireUser, route } from "@/lib/api";
import { assertParent, parentScope } from "@/lib/access";
import { recordScamCheck } from "@/lib/ai/tools";
import { db } from "@/lib/db";
import { assertOn } from "@/lib/switches";

export const GET = route(async () => {
  const user = await requireUser("PAYER", "PARENT", "ADMIN");
  return { checks: await db.scamCheckRequest.findMany({ where: { parent: parentScope(user) }, orderBy: { createdAt: "desc" }, take: 50 }) };
});

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  rateLimit(`scam:${user.id}`, 20, 60_000);
  const d = await body(req, z.object({ parentId: z.string(), text: z.string().trim().min(3, "please paste or say the message").max(4000), callerNumber: z.string().trim().max(20).optional() }));
  const parent = await assertParent(user, d.parentId);
  await assertOn("scam_shield", parent.city);
  return recordScamCheck(parent, d.text, d.callerNumber);
});
