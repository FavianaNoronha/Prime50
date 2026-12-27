import { z } from "zod";
import { HttpError, body, rateLimit, requireUser, route, visitorKey } from "@/lib/api";
import { endSession, getHalfway, homeFor, startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { NEW_PHONE, checkCode } from "@/lib/second-step";

const schema = z.object({ code: z.string().trim().min(6, "please type the whole code").max(20) });

/** The second sign-in step. */
export const POST = route(async (req) => {
  const half = await getHalfway();
  if (!half) throw new HttpError(401, "Please sign in with your password first.");
  rateLimit(`code-from:${visitorKey(req)}`, 30, 60_000);
  const { user, backup } = await checkCode(half.id, (await body(req, schema)).code);
  await startSession(user, true);
  return { home: homeFor(user.role), backup };
});
/** A new phone. Needs a code from the old one, or a backup code. */
export const DELETE = route(async (req) => {
  const user = await requireUser("ADMIN");
  await checkCode(user.id, (await body(req, schema)).code);
  await db.user.update({ where: { id: user.id }, data: NEW_PHONE });
  await endSession();
  return { home: "/login" };
});
