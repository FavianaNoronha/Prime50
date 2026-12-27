import { BRAND } from "@/lib/catalog";
import { after } from "next/server";
import { z } from "zod";
import { HttpError, body, rateLimit, route } from "@/lib/api";
import { db } from "@/lib/db";
import { emailLive, sendEmail } from "@/lib/email";
import { RESET_MINUTES, makeResetToken } from "@/lib/reset-token";

export const POST = route(async (req) => {
  const email = (await body(req, z.object({ email: z.email() }))).email.toLowerCase();
  if (!emailLive()) throw new HttpError(503, "Password emails are not switched on yet. Please write to us from the Contact page.");
  rateLimit("forgot", 60, 60_000);
  rateLimit(`forgot:${email}`, 3, 15 * 60_000);
  // Sent after the answer, and the answer is always the same, so nobody can find out who has an account.
  after(async () => {
    const user = await db.user.findUnique({ where: { email } });
    if (user?.email) await sendEmail(user.email, `Choose a new ${BRAND} password`, `Hello ${user.name},\n\nOpen this link to choose a new password:\n${process.env.APP_URL}/reset?token=${await makeResetToken(user)}\n\nIt works once, for ${RESET_MINUTES} minutes. If you did not ask for it, you can ignore this email. ${BRAND} will never ask you for your password.`);
  });
  return { ok: true };
});
