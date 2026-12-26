import { z } from "zod";
import { MedSlot } from "@prisma/client";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { db } from "@/lib/db";
import { toMedView } from "@/lib/meds";

const schema = z.object({
  parentId: z.string(),
  name: z.string().trim().min(2).max(80),
  dosage: z.string().trim().min(1).max(60),
  instructions: z.string().trim().max(160).optional(),
  slots: z.array(z.enum(MedSlot)).min(1, "choose at least one time of day"),
  daysSupplyLeft: z.number().int().min(0).max(365),
});

export const GET = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT", "ADMIN"), parentId = new URL(req.url).searchParams.get("parentId");
  if (!parentId) throw new HttpError(400, "Which member?");
  await assertParent(user, parentId);
  return { medications: (await db.medication.findMany({ where: { parentId, isActive: true }, orderBy: { name: "asc" } })).map(toMedView) };
});

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const { slots, ...d } = await body(req, schema);
  await assertParent(user, d.parentId);
  await db.medication.createMany({ data: [...new Set(slots)].map((scheduleSlot) => ({ ...d, scheduleSlot })) });
  return { ok: true };
});
