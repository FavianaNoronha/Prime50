import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/** Links in WhatsApp replies open one file for 15 minutes. After that, the person signs in to see it. */
export const LINK_MINUTES = 15;
const sign = (name: string, exp: number) => createHmac("sha256", `file-link:${process.env.JWT_SECRET}`).update(`${name}.${exp}`).digest("base64url");

export function signedFileUrl(fileUrl: string, now = Date.now()) {
  const name = fileUrl.split("/").pop()!, exp = Math.floor(now / 1000) + LINK_MINUTES * 60;
  return `${process.env.APP_URL ?? "http://localhost:3000"}/api/files/${name}?exp=${exp}&sig=${sign(name, exp)}`;
}
export function linkIsGood(name: string, exp: string | null, sig: string | null, now = Date.now()) {
  if (!exp || !sig || !process.env.JWT_SECRET || !(Number(exp) * 1000 > now)) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(name, Number(exp)));
  return a.length === b.length && timingSafeEqual(a, b);
}
