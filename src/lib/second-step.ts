import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import { HttpError } from "./api";
import { db } from "./db";
import { parseJson } from "./format";
import { seal, unseal } from "./storage";
import { matchStep, newSecret } from "./totp";

const MAX_WRONG = 5, LOCK_MIN = 15, BACKUPS = 10;
const hash = (code: string) => createHash("sha256").update(`backup:${code}`).digest("base64url");
const open = (sealed: string) => unseal(Buffer.from(sealed, "base64")).toString();
const CLEAR = { codeFails: 0, codeLockedUntil: null };

/** The secret to show while setting up. Made once, and never shown again after the first right code. */
export async function setupSecret(user: User) {
  if (user.codeSetAt) throw new HttpError(400, "This is already set up.");
  if (!user.codeSeed) await db.user.updateMany({ where: { id: user.id, codeSeed: null }, data: { codeSeed: seal(Buffer.from(newSecret())).toString("base64") } });
  return open((await db.user.findUniqueOrThrow({ where: { id: user.id } })).codeSeed!);
}

/** Checks a code from the app, or an unused backup code. The first right code finishes the setup and returns the backup codes, once. */
export async function checkCode(id: string, typed: string): Promise<{ user: User; backup?: string[] }> {
  const code = typed.replace(/[\s-]/g, "").toUpperCase(), now = new Date();
  // Counted before the check, so many guesses sent at once cannot slip through together.
  await db.user.updateMany({ where: { id, codeLockedUntil: { lte: now } }, data: CLEAR });
  const go = await db.user.updateMany({ where: { id, codeLockedUntil: null, codeFails: { lt: MAX_WRONG } }, data: { codeFails: { increment: 1 } } });
  if (!go.count) {
    await db.user.updateMany({ where: { id, codeLockedUntil: null }, data: { codeLockedUntil: new Date(now.getTime() + LOCK_MIN * 60_000) } });
    throw new HttpError(429, `Too many wrong codes. Please wait ${LOCK_MIN} minutes.`);
  }
  const u = await db.user.findUniqueOrThrow({ where: { id } });
  if (!u.codeSeed) throw new HttpError(400, "Please set up your authenticator app first.");
  if (/^\d{6}$/.test(code)) {
    const step = matchStep(open(u.codeSeed), code, u.codeStep);
    if (step !== null) {
      const backup = u.codeSetAt ? undefined : Array.from({ length: BACKUPS }, () => randomBytes(5).toString("hex").toUpperCase());
      const done = await db.user.updateMany({
        where: { id, codeSeed: u.codeSeed, codeSetAt: u.codeSetAt, codeStep: { lt: step } },
        data: { ...CLEAR, codeStep: step, ...(backup && { codeSetAt: now, backupCodes: JSON.stringify(backup.map(hash)) }) },
      });
      if (done.count) return { user: await db.user.findUniqueOrThrow({ where: { id } }), backup: backup?.map((c) => `${c.slice(0, 5)}-${c.slice(5)}`) };
    }
  } else if (u.codeSetAt) {
    const left = parseJson<string[]>(u.backupCodes, []), rest = left.filter((h) => h !== hash(code));
    if (rest.length < left.length) {
      const done = await db.user.updateMany({ where: { id, backupCodes: u.backupCodes }, data: { ...CLEAR, backupCodes: JSON.stringify(rest) } });
      if (done.count) return { user: await db.user.findUniqueOrThrow({ where: { id } }) };
    }
  }
  throw new HttpError(400, "That code is not right, or was already used. Please wait for the next one.");
}
export const backupsLeft = (u: User) => parseJson<string[]>(u.backupCodes, []).length;
/** Starts over with a new phone. Every device is signed out, because the pass is tied to the old secret. */
export const NEW_PHONE = { codeSeed: null, codeSetAt: null, codeStep: 0, codeFails: 0, codeLockedUntil: null, backupCodes: null };
