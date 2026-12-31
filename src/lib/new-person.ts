import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { HttpError } from "./api";
import { CITY_KEYS } from "./catalog";
import { db } from "./db";
import { TIER_KEYS } from "./dispatch-rules";
import { notifyFamily } from "./notifications";
import { firstName } from "./format";
import { payRules } from "./pay";
import { startHours } from "./pay-rules";

// Somebody who has proved a mobile number or a Google account and is not with us yet. The proof waits in a signed cookie while they fill in a few details.
const COOKIE = "p50_new", MIN = 30;
const key = () => new TextEncoder().encode(`new:${process.env.JWT_SECRET}`);
export type Proved = { phone: string } | { googleId: string; email: string; name: string };

export async function keepProof(p: Proved) {
  (await cookies()).set(COOKIE, await new SignJWT(p).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${MIN}m`).sign(key()),
    { path: "/", httpOnly: true, sameSite: "lax", maxAge: MIN * 60, secure: (process.env.APP_URL ?? "").startsWith("https") });
}
export async function readProof(): Promise<Proved | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  try { return (await jwtVerify(t, key(), { algorithms: ["HS256"] })).payload as unknown as Proved; } catch { return null; }
}
export const dropProof = async () => (await cookies()).delete(COOKIE);

/** Members whose family said they may sign in with this number. */
export const invitedAs = (p: Proved) => ("phone" in p ? db.parentProfile.findMany({ where: { loginPhone: p.phone, userId: null }, include: { payer: { select: { name: true } } } }) : Promise.resolve([]));

/** Nobody can sign in with this as a password. It only gives the session something to be tied to. */
export const noPassword = () => ({ passwordHash: `none-${randomBytes(24).toString("hex")}`, hasPassword: false });

const name = z.string().trim().min(2, "please enter your name").max(80);
export const finishSchema = z.discriminatedUnion("as", [
  z.object({ as: z.literal("FAMILY"), name, payerSegment: z.enum(["INTER_STATE", "NRI", "SAME_CITY", "SELF_PAYING"]), email: z.email("please check your email address").optional(), phone: z.string().trim().max(20).optional() }),
  z.object({ as: z.literal("MEMBER"), parentId: z.string() }),
  z.object({
    as: z.literal("HELPER"), name, city: z.enum(CITY_KEYS), languages: z.string().trim().min(2, "please list the languages you speak").max(120), tier: z.enum(TIER_KEYS),
    qualification: z.string().trim().min(2, "please tell us your training or experience").max(160), phone: z.string().trim().min(8, "please enter a number we can reach you on").max(20).optional(),
  }),
]);

export async function finishJoining(p: Proved, d: z.infer<typeof finishSchema>) {
  const who = "phone" in p ? { phoneLogin: p.phone, phone: p.phone } : { googleId: p.googleId, email: p.email };
  if (await db.user.findFirst({ where: "phone" in p ? { phoneLogin: p.phone } : { googleId: p.googleId } })) throw new HttpError(409, "You already have an account. Please sign in.");
  const free = async (email: string) => { if (await db.user.findUnique({ where: { email } })) throw new HttpError(409, "There is already an account with that email. Sign in there, then add this way of signing in under My account."); return email; };
  if ("email" in p) await free(p.email);

  if (d.as === "MEMBER") {
    const m = (await invitedAs(p)).find((x) => x.id === d.parentId);
    if (!m) throw new HttpError(404, "That invitation is not here any more. Please ask your family to add your number again.");
    const user = await db.$transaction(async (tx) => {
      const u = await tx.user.create({ data: { ...who, ...noPassword(), name: m.fullName, role: "PARENT", uiMode: "SENIOR" } });
      // Two phones cannot both become the same person.
      if (!(await tx.parentProfile.updateMany({ where: { id: m.id, userId: null }, data: { userId: u.id } })).count) throw new HttpError(409, "This person has already signed in on another phone.");
      return u;
    });
    await notifyFamily(m, `${firstName(m.fullName)} can now sign in with their own mobile number.`);
    return { user, home: "/parent" };
  }
  const contact = "phone" in p ? {} : { phone: d.phone || null };
  if (d.as === "HELPER") {
    if (!("phone" in p) && !d.phone) throw new HttpError(400, "Please enter a phone number we can reach you on.");
    const user = await db.user.create({ data: { ...who, ...contact, ...noPassword(), name: d.name, role: "COMPANION", companion: { create: { city: d.city, languages: d.languages, qualification: d.qualification, tier: d.tier, isActive: false, takingJobs: false, appliedAt: new Date(), ...startHours(await payRules()) } } } });
    return { user, home: "/companion/start" };
  }
  const nri = d.payerSegment === "NRI", email = !("email" in p) && d.email ? await free(d.email.toLowerCase()) : undefined;
  const user = await db.user.create({ data: { ...who, ...contact, ...noPassword(), ...(email && { email }), name: d.name, payerSegment: d.payerSegment, currency: nri ? "USD" : "INR", country: nri ? "INTL" : "IN" } });
  return { user, home: "/dashboard/members/new" };
}
