import { z } from "zod";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { db } from "@/lib/db";

const n = (min: number, max: number) => z.number().int().min(min).max(max).optional();
const schema = z.object({ parentId: z.string(), systolic: n(60, 260), diastolic: n(30, 160), bloodSugar: n(20, 700), pulse: n(25, 230) });

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const d = await body(req, schema);
  await assertParent(user, d.parentId);
  if ((d.systolic === undefined) !== (d.diastolic === undefined)) throw new HttpError(400, "Blood pressure needs both numbers.");
  if (d.systolic === undefined && d.bloodSugar === undefined && d.pulse === undefined) throw new HttpError(400, "Enter at least one reading.");
  await db.vitalLog.create({ data: d });
  return { ok: true };
});
