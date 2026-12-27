import { z } from "zod";
import { HttpError, body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { sosHelp } from "@/lib/nearby";
import { sendHelper } from "@/lib/sos";
import { requireStaff } from "@/lib/staff";

export const POST = route(async (req, { id }) => {
  const staff = await requireStaff("CUSTOMERS"), { companionId } = await body(req, z.object({ companionId: z.string() }));
  const a = await db.sosAlert.findUnique({ where: { id }, include: { parent: true } });
  if (!a) throw new HttpError(404, "Alert not found.");
  await sendHelper(staff, id, companionId, (await sosHelp(a))?.at ?? null);
});
