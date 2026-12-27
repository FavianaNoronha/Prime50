import { z } from "zod";
import { HttpError, body, rateLimit, route, visitorKey } from "@/lib/api";
import { nextStop, startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";

const DUMMY = hashPassword("not-a-real-account");

export const POST = route(async (req) => {
  const { email, password } = await body(req, z.object({ email: z.email(), password: z.string().min(1) }));
  rateLimit(`login:${email.toLowerCase()}`, 8, 60_000);
  rateLimit(`login-from:${visitorKey(req)}`, 60, 60_000);
  const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });
  // Always does the same work, so timing does not reveal which emails exist.
  const ok = verifyPassword(password, user?.hasPassword ? user.passwordHash : DUMMY);
  if (!user || !ok) throw new HttpError(401, "That email and password do not match.");
  await startSession(user);
  return { home: nextStop(user) };
});
