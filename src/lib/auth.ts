import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import type { Role, User } from "@prisma/client";
import { createHash } from "node:crypto";
import { DEMO_MODE } from "./catalog";
import { db } from "./db";
import { isDemo } from "./phone";

const COOKIE = "p50_session";
const DAYS = 14;

function key() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET is missing or too short. Run npm run setup.");
  return new TextEncoder().encode(secret);
}

/** Changes with the password, so a new password signs out every other phone and computer. */
const stamp = (passwordHash: string) => createHash("sha256").update(passwordHash).digest("base64url").slice(0, 16);

type Pass = Pick<User, "id" | "email" | "role" | "uiMode" | "passwordHash" | "codeSeed" | "codeSetAt">;
/** Admins see every family, so a password alone is not enough. Demo people have no password worth guarding, and exist only in demo mode. */
export const needsCode = (u: Pick<User, "role" | "email">) => u.role === "ADMIN" && !(DEMO_MODE && isDemo(u));
/** Proof that the code was given. Tied to the phone, so changing it signs out every device. */
const proof = (u: Pass) => (u.codeSetAt && u.codeSeed ? stamp(u.codeSeed) : null);
const HALF_MIN = 15;

/** `at` is when they really signed in. It is carried over when a session is made longer. */
const issue = (user: Pass, passed: boolean, at = Math.floor(Date.now() / 1000)) =>
  new SignJWT({ v: stamp(user.passwordHash), at, ...(passed && proof(user) && { c: proof(user) }) }).setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt()
    .setExpirationTime(needsCode(user) && !passed ? `${HALF_MIN}m` : `${DAYS}d`).sign(key());
const base = () => ({ path: "/", sameSite: "lax", maxAge: DAYS * 86400, secure: (process.env.APP_URL ?? "").startsWith("https") }) as const;

/** `passed` is true only straight after a right code. Without it an admin gets a pass that opens nothing but the code page. */
export async function startSession(user: Pass, passed = false) {
  const jar = await cookies();
  jar.set(COOKIE, await issue(user, passed), { ...base(), httpOnly: true });
  jar.set("p50_mode", user.uiMode === "SENIOR" ? "senior" : "family", base());
  jar.delete("p50_parent");
}

/** Someone who uses the app stays signed in. A parent must not meet a sign-in page on the day they need SOS. Only for API routes, because pages cannot set cookies. */
export async function keepSession(user: Pass) {
  const jar = await cookies(), token = jar.get(COOKIE)?.value;
  const { iat, at } = JSON.parse(Buffer.from(token?.split(".")[1] ?? "e30", "base64url").toString()) as { iat?: number; at?: number };
  if (!iat || Date.now() / 1000 - iat < 86400) return;
  jar.set(COOKIE, await issue(user, true, at ?? iat), { ...base(), httpOnly: true }); // only reached by someone fully signed in
  jar.set("p50_mode", user.uiMode === "SENIOR" ? "senior" : "family", base());
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
  jar.delete("p50_parent");
}

const readPass = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    const user = payload.sub ? await db.user.findUnique({ where: { id: payload.sub } }) : null;
    if (!user || payload.v !== stamp(user.passwordHash)) return null;
    return { user, at: Number(payload.at ?? 0), full: !needsCode(user) || (!!proof(user) && payload.c === proof(user)) };
  } catch {
    return null;
  }
});
/** The signed-in user, read fresh from the database so role changes apply at once. An admin who has not given the code counts as nobody. */
export const getUser = async () => { const p = await readPass(); return p?.full ? p.user : null; };
/** Signed in within the last few minutes. Asked of people who have no password to type again. */
export const justSignedIn = async () => Date.now() / 1000 - ((await readPass())?.at ?? 0) < 600;
/** Someone whose password was right and whose code is still to come. */
export const getHalfway = async () => { const p = await readPass(); return p && !p.full ? p.user : null; };

export const homeFor = (role: Role) =>
  ({ PAYER: "/dashboard", PARENT: "/parent", COMPANION: "/companion", ADMIN: "/admin", HOSPITAL_DESK: "/admin/hospital-intake", HR_ADMIN: "/admin/corporate" })[role];

/** Where to go straight after the password. */
export const nextStop = (u: Pick<User, "role" | "email">) => (needsCode(u) ? "/login/code" : homeFor(u.role));

/** For pages: sends people to sign in, or to their own home if the page is not theirs. */
export async function requirePage(...roles: Role[]) {
  const user = await getUser();
  if (!user) redirect((await getHalfway()) ? "/login/code" : "/login");
  if (roles.length && !roles.includes(user.role)) redirect(homeFor(user.role));
  return user;
}
