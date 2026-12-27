import { HttpError, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { db } from "@/lib/db";
import { answerSos, sosState } from "@/lib/sos";
import { requireStaff } from "@/lib/staff";

/** The screen that sent the alert asks whether anyone has answered. */
export const GET = route(async (_req, { id }) => {
  const user = await requireUser("PAYER", "PARENT");
  const a = await db.sosAlert.findUnique({ where: { id } });
  if (!a) throw new HttpError(404, "Alert not found.");
  await assertParent(user, a.parentId);
  return sosState(a);
});
export const PATCH = route(async (_req, { id }) => {
  await answerSos(await requireStaff("CUSTOMERS"), id);
  return { ok: true };
});
