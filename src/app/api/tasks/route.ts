import { z } from "zod";
import { body, rateLimit, requireUser, route } from "@/lib/api";
import { circleAccess } from "@/lib/circle";
import { db } from "@/lib/db";

const schema = z.object({ parentId: z.string(), title: z.string().trim().min(2, "please say what needs doing").max(160), dueOn: z.iso.date().optional(), who: z.string().trim().max(80).optional() });

/** Everyone in the family circle can add to the shared list. */
export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  rateLimit(`task:${user.id}`, 60, 60_000);
  const d = await body(req, schema);
  await circleAccess(user, d.parentId);
  return { task: await db.familyTask.create({ data: { ...d, addedBy: user.name } }) };
});
