import { z } from "zod";
import { HttpError, body, rateLimit, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { db } from "@/lib/db";
import { toPhone } from "@/lib/phone";

/** The family says which mobile number a member may sign in with. Nothing opens until that person types a code and says yes. */
export const PUT = route(async (req, { id }) => {
  const user = await requireUser("PAYER"), p = await assertParent(user, id);
  rateLimit(`login-phone:${user.id}`, 10, 10 * 60_000);
  const { phone } = await body(req, z.object({ phone: z.string().trim().max(25) }));
  if (p.userId) throw new HttpError(400, "They already sign in by themselves.");
  if (!phone) { await db.parentProfile.update({ where: { id }, data: { loginPhone: null } }); return { ok: true }; }
  const loginPhone = toPhone(phone);
  if (!loginPhone) throw new HttpError(400, "Please check the mobile number. An Indian number has 10 digits.");
  if (loginPhone === user.phoneLogin) throw new HttpError(400, "That is your own number. They need a number of their own to sign in.");
  await db.parentProfile.update({ where: { id }, data: { loginPhone } });
});
