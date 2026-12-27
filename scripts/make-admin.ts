// Makes the first admin of the live site, or a new password link for one: npm run live:admin -- someone@your-domain "Their Name"
// If an admin lost both their phone and backup codes, add --new-phone. Be sure it is really them who asks.
import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { hashPassword } from "../src/lib/password";
import { RESET_MINUTES, makeResetToken } from "../src/lib/reset-token";

const newPhone = process.argv.includes("--new-phone");
const [raw, name = "Admin"] = process.argv.slice(2).filter((a) => a !== "--new-phone"), email = raw?.toLowerCase();
const db = new PrismaClient();
async function main() {
  if (!email?.includes("@")) throw new Error('Write it like this: npm run live:admin -- someone@your-domain "Their Name"');
  const old = await db.user.findUnique({ where: { email } });
  if (old && old.role !== "ADMIN") throw new Error("That email already belongs to an account that is not an admin.");
  const user = old ?? (await db.user.create({ data: { email, name, role: "ADMIN", passwordHash: hashPassword(randomBytes(32).toString("hex")) } }));
  if (newPhone) await db.user.update({ where: { id: user.id }, data: { codeSeed: null, codeSetAt: null, codeStep: 0, codeFails: 0, codeLockedUntil: null, backupCodes: null } });
  console.log(`Open this once, within ${RESET_MINUTES} minutes, to choose the password. Share it with nobody:\n${process.env.APP_URL}/reset?token=${await makeResetToken(user)}`);
}
main().catch((e: Error) => { console.error(e.message); process.exitCode = 1; }).finally(() => db.$disconnect());
