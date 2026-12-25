// One-time links for choosing a password. The current password is part of the signature, so a link dies as soon as it is used.
import { SignJWT, decodeJwt, jwtVerify } from "jose";

export const RESET_MINUTES = 60;
type Who = { id: string; passwordHash: string };
const key = (u: Who) => new TextEncoder().encode(`reset:${process.env.JWT_SECRET}:${u.passwordHash}`);

export const makeResetToken = (u: Who, now = new Date()) =>
  new SignJWT({ use: "reset" }).setProtectedHeader({ alg: "HS256" }).setSubject(u.id).setExpirationTime(Math.floor(now.getTime() / 1000) + RESET_MINUTES * 60).sign(key(u));

export async function readResetToken<T extends Who>(token: string, find: (id: string) => Promise<T | null>) {
  try {
    const id = decodeJwt(token).sub, user = id ? await find(id) : null;
    if (!user) return null;
    const { payload } = await jwtVerify(token, key(user), { algorithms: ["HS256"] });
    return payload.use === "reset" ? user : null;
  } catch {
    return null;
  }
}
