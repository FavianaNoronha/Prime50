import { z } from "zod";
import { HttpError, body, rateLimit, route } from "@/lib/api";
import { startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";

// Public sign-up only ever creates a paying family account. Companions and staff are added by admin.
const schema = z.object({
  name: z.string().trim().min(2, "please enter your name").max(80),
  email: z.email(),
  phone: z.string().trim().max(20).optional(),
  password: z.string().min(8, "use at least 8 characters").max(200),
  payerSegment: z.enum(["INTER_STATE", "NRI", "SAME_CITY", "SELF_PAYING"]),
});

export const POST = route(async (req) => {
  const d = await body(req, schema);
  rateLimit("register", 30, 60_000);
  const email = d.email.toLowerCase();
  if (await db.user.findUnique({ where: { email } })) throw new HttpError(409, "There is already an account with that email. Try signing in.");
  const nri = d.payerSegment === "NRI";
  const user = await db.user.create({
    data: {
      name: d.name, email, phone: d.phone || null, passwordHash: hashPassword(d.password),
      payerSegment: d.payerSegment, currency: nri ? "USD" : "INR", country: nri ? "INTL" : "IN",
    },
  });
  await startSession(user);
  return { home: "/dashboard/members/new" };
});
