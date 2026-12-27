import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { HttpError } from "./api";
import { BRAND, DEMO_MODE } from "./catalog";
import { db } from "./db";
import { showPhone, toPhone } from "./phone";

export const CODE_MIN = 10, MAX_TRIES = 5, WAIT_SEC = 30;
const PER_HOUR = 5, FROM_PER_HOUR = 20;
const HOUR = 3600_000;
const mac = (what: string) => createHmac("sha256", `phone:${process.env.JWT_SECRET}`).update(what).digest("base64url");
const keys = () => !!(process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID);

/** Off on a real site until a text message account is connected. In demo mode the code is shown on the screen instead. */
export const phoneReady = () => keys() || DEMO_MODE;
/** Text messages cost money and are a known target for fraud, so only these country codes are served. */
const countries = () => (process.env.SMS_COUNTRIES || "91").split(",").map((c) => c.trim()).filter(Boolean);

export function cleanPhone(typed: string) {
  const phone = toPhone(typed);
  if (!phone) throw new HttpError(400, "Please check the mobile number. An Indian number has 10 digits.");
  if (!countries().some((c) => phone.startsWith(`+${c}`))) throw new HttpError(400, "We can only text codes to Indian numbers for now. Please use Google or your email instead.");
  return phone;
}

async function text(phone: string, code: string) {
  let r: Response;
  try {
    r = await fetch("https://control.msg91.com/api/v5/flow", {
      method: "POST", signal: AbortSignal.timeout(15_000), cache: "no-store",
      headers: { authkey: process.env.MSG91_AUTH_KEY!, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({ template_id: process.env.MSG91_TEMPLATE_ID, short_url: "0", recipients: [{ mobiles: phone.slice(1), otp: code }] }),
    });
  } catch { throw new HttpError(502, "The text message could not be sent. Please try again, or use another way to sign in."); }
  const reply = (await r.json().catch(() => null)) as { type?: string } | null;
  // Never logs the number or the code.
  if (!r.ok || reply?.type !== "success") { console.error("Text message service:", r.status); throw new HttpError(502, "The text message could not be sent. Please try again, or use another way to sign in."); }
}

/** Sends a new code. The answer is the same whether or not the number has an account. */
export async function sendCode(typed: string, visitor: string, now = new Date()) {
  if (!phoneReady()) throw new HttpError(503, "Signing in with a mobile number is not open yet. Please use your email.");
  const phone = cleanPhone(typed), from = mac(`from:${visitor}`), since = (ms: number) => ({ gt: new Date(now.getTime() - ms) });
  await db.phoneCode.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 48 * HOUR) } } });
  const [last, hour, mine, today] = await Promise.all([
    db.phoneCode.findFirst({ where: { phone }, orderBy: { createdAt: "desc" } }), db.phoneCode.count({ where: { phone, createdAt: since(HOUR) } }),
    db.phoneCode.count({ where: { from, createdAt: since(HOUR) } }), db.phoneCode.count({ where: { createdAt: since(24 * HOUR) } }),
  ]);
  if (last && now.getTime() - last.createdAt.getTime() < WAIT_SEC * 1000) throw new HttpError(429, `Please wait ${WAIT_SEC} seconds before asking for another code.`);
  if (hour >= PER_HOUR || mine >= FROM_PER_HOUR) throw new HttpError(429, "Too many codes were asked for. Please try again in an hour, or use another way to sign in.");
  if (today >= Number(process.env.SMS_PER_DAY || 500)) { console.error("The daily limit for text messages is reached."); throw new HttpError(503, "We cannot send more codes today. Please use your email or Google."); }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const row = await db.phoneCode.create({ data: { phone, codeHash: mac(`${phone}:${code}`), from, createdAt: now, expiresAt: new Date(now.getTime() + CODE_MIN * 60_000) } });
  if (keys()) { try { await text(phone, code); } catch (e) { await db.phoneCode.delete({ where: { id: row.id } }); throw e; } }
  return { phone: showPhone(phone), minutes: CODE_MIN, wait: WAIT_SEC, ...(!keys() && { demo: `${BRAND}: your code is ${code}. Do not share it with anyone.`, demoCode: code }) };
}

/** Only the newest code works, once, and each wrong try is counted before it is checked. Returns the proved number. */
export async function checkPhoneCode(typed: string, code: string, now = new Date()) {
  const phone = cleanPhone(typed);
  const row = await db.phoneCode.findFirst({ where: { phone }, orderBy: { createdAt: "desc" } });
  const old = new HttpError(400, "That code has run out. Please ask for a new one.");
  if (!row || row.usedAt || row.expiresAt <= now) throw old;
  if (!(await db.phoneCode.updateMany({ where: { id: row.id, usedAt: null, fails: { lt: MAX_TRIES } }, data: { fails: { increment: 1 } } })).count) throw new HttpError(429, "Too many wrong tries. Please ask for a new code.");
  const a = Buffer.from(mac(`${phone}:${code.replace(/\D/g, "")}`)), b = Buffer.from(row.codeHash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpError(400, "That code is not right. Please check it and try again.");
  if (!(await db.phoneCode.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: now } })).count) throw old;
  return phone;
}
