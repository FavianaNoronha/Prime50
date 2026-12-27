// The six-digit codes an authenticator app makes (RFC 6238). No database access, so it can be unit tested.
import { createHmac, randomBytes } from "node:crypto";

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const newSecret = () => [...randomBytes(32)].map((b) => ABC[b & 31]).join("");
function bytes(secret: string) {
  let bits = "";
  for (const c of secret) bits += ABC.indexOf(c).toString(2).padStart(5, "0");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
}
export const stepAt = (now: number) => Math.floor(now / 30_000);
export function codeFor(secret: string, step: number) {
  const n = Buffer.alloc(8);
  n.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", bytes(secret)).update(n).digest(), at = h[19] & 15;
  return String((h.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** The step a code belongs to, or null. A clock half a minute out still works. A step already used does not. */
export function matchStep(secret: string, code: string, lastUsed: number, now = Date.now()) {
  const s = stepAt(now);
  return [s, s - 1, s + 1].find((x) => x > lastUsed && codeFor(secret, x) === code) ?? null;
}
export const setupLink = (secret: string, email: string, brand: string) =>
  `otpauth://totp/${encodeURIComponent(`${brand}:${email}`)}?secret=${secret}&issuer=${encodeURIComponent(brand)}`;
