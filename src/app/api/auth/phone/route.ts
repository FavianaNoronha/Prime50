import { z } from "zod";
import { HttpError, body, rateLimit, requireUser, route, visitorKey } from "@/lib/api";
import { nextStop, startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { invitedAs, keepProof } from "@/lib/new-person";
import { checkPhoneCode, sendCode } from "@/lib/phone-code";

const phone = z.string().trim().min(1, "please enter your mobile number").max(25);

/** Sends a code. */
export const POST = route(async (req) => {
  rateLimit("phone-code", 60, 60_000);
  return sendCode((await body(req, z.object({ phone }))).phone, visitorKey(req));
});

/** Checks the code. Signs in, adds the number to the account that is already open, or lets a new person go on to their details. */
export const PUT = route(async (req) => {
  const d = await body(req, z.object({ phone, code: z.string().trim().min(6, "please type all six digits").max(12), add: z.boolean().optional() }));
  rateLimit(`phone-check:${visitorKey(req)}`, 40, 60_000);
  const me = d.add ? await requireUser() : null;
  const proved = await checkPhoneCode(d.phone, d.code);
  const owner = await db.user.findUnique({ where: { phoneLogin: proved } });
  if (me) {
    if (owner && owner.id !== me.id) throw new HttpError(409, "That number already signs in to another account.");
    await db.user.update({ where: { id: me.id }, data: { phoneLogin: proved, phone: me.phone ?? proved } });
    return { added: true };
  }
  if (owner) { await startSession(owner); return { home: nextStop(owner) }; }
  await keepProof({ phone: proved });
  return { home: "/register/details", invited: (await invitedAs({ phone: proved })).length > 0 };
});
