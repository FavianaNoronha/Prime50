import "server-only";
import { HttpError } from "./api";
import { getUser, nextStop, startSession } from "./auth";
import { db } from "./db";
import type { Trip } from "./google";
import { keepProof } from "./new-person";

/** After Google says who someone is: sign in, add Google to the open account, or go on to the details. Returns where to go. */
export async function arrive(g: { googleId: string; email: string; name: string }, trip: Trip) {
  const owner = await db.user.findUnique({ where: { googleId: g.googleId } });
  if (trip.link) {
    const me = await getUser();
    if (!me || me.id !== trip.link) throw new HttpError(401, "Please sign in again, then add Google.");
    if (owner && owner.id !== me.id) throw new HttpError(409, "That Google account already signs in to another account.");
    await db.user.update({ where: { id: me.id }, data: { googleId: g.googleId } });
    return "/account";
  }
  if (owner) { await startSession(owner); const home = nextStop(owner); return home === "/dashboard" ? trip.next ?? home : home; }
  // An address typed at sign-up was never proved, so Google alone must not open that account.
  if (await db.user.findUnique({ where: { email: g.email } })) throw new HttpError(409, "There is already an account with that email. Sign in with your password, then add Google under My account.");
  await keepProof(g);
  return `/register/details${trip.helper ? "?as=helper" : trip.next ? `?next=${encodeURIComponent(trip.next)}` : ""}`;
}
/** Only two places may be returned to after signing in. */
export const safeNext = (n: string | null) => (n && (/^\/join\/[A-Z0-9]{10}$/i.test(n) || n === "/dashboard/book") ? n : undefined);
