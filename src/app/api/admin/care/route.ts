import { randomBytes } from "node:crypto";
import { z } from "zod";
import { HttpError, body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { requireStaff } from "@/lib/staff";

/** Adds a care manager. They sign in to the ops desk, so ops should only add people they trust with it. */
export const POST = route(async (req) => {
  await requireStaff("CUSTOMERS");
  const d = await body(req, z.object({ name: z.string().trim().min(2).max(80), email: z.email(), phone: z.string().trim().min(6).max(20) }));
  const email = d.email.toLowerCase();
  if (await db.user.findUnique({ where: { email } })) throw new HttpError(409, "Someone already uses that email.");
  const password = randomBytes(6).toString("base64url");
  await db.user.create({ data: { ...d, email, role: "ADMIN", passwordHash: hashPassword(password) } });
  return { message: `Added. First password for ${email}: ${password}` };
});

/** Chooses who looks after a member. */
export const PATCH = route(async (req) => {
  await requireStaff("CUSTOMERS");
  const { parentId, careManagerId } = await body(req, z.object({ parentId: z.string(), careManagerId: z.string().nullable() }));
  if (careManagerId && !(await db.user.findFirst({ where: { id: careManagerId, role: "ADMIN" } }))) throw new HttpError(400, "That person cannot be a care manager.");
  await db.parentProfile.update({ where: { id: parentId }, data: { careManagerId } });
  return { ok: true };
});
