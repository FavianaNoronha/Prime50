import { z } from "zod";
import { HttpError, body, rateLimit, route } from "@/lib/api";
import { nextStop, startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { readResetToken } from "@/lib/reset-token";

export const POST = route(async (req) => {
  rateLimit("reset", 30, 60_000);
  const { token, password } = await body(req, z.object({ token: z.string().max(1000), password: z.string().min(8, "use at least 8 characters").max(200) }));
  const user = await readResetToken(token, (id) => db.user.findUnique({ where: { id } }));
  const done = user && (await db.user.updateMany({ where: { id: user.id, passwordHash: user.passwordHash }, data: { passwordHash: hashPassword(password), hasPassword: true } }));
  if (!user || !done?.count) throw new HttpError(400, "This link has run out or was already used. Please ask for a new one.");
  await startSession(await db.user.findUniqueOrThrow({ where: { id: user.id } }));
  return { home: nextStop(user) };
});
