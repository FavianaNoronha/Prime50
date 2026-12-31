import { randomBytes } from "node:crypto";
import { z } from "zod";
import { HttpError, body, route } from "@/lib/api";
import { CITY_KEYS } from "@/lib/catalog";
import { TIER_KEYS } from "@/lib/dispatch-rules";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { requireStaff } from "@/lib/staff";
import { payRules } from "@/lib/pay";
import { startHours } from "@/lib/pay-rules";

const schema = z.object({
  name: z.string().trim().min(2).max(80), email: z.email(), phone: z.string().trim().min(6).max(20),
  city: z.enum(CITY_KEYS), tier: z.enum(TIER_KEYS).default("CARE_COMPANION"), languages: z.string().trim().min(2).max(120), qualification: z.string().trim().min(2).max(120),
});

export const GET = route(async () => {
  await requireStaff("HELPERS");
  return { companions: await db.companionProfile.findMany({ include: { user: { select: { name: true, email: true, phone: true } } }, orderBy: { createdAt: "desc" } }) };
});

export const POST = route(async (req) => {
  await requireStaff("HELPERS");
  const { name, email: raw, phone, ...profile } = await body(req, schema);
  const email = raw.toLowerCase();
  if (await db.user.findUnique({ where: { email } })) throw new HttpError(409, "Someone already uses that email.");
  const password = randomBytes(6).toString("base64url");
  await db.user.create({ data: { name, email, phone, role: "COMPANION", passwordHash: hashPassword(password), companion: { create: { ...profile, ...startHours(await payRules()) } } } });
  return { message: `Added. First password for ${email}: ${password}` };
});
