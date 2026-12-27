import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { firstName } from "./format";

type Tx = Prisma.TransactionClient;
/** Finished visits with this member, for each helper. */
export async function visitsWith(parentId: string, tx: Tx = db) {
  const rows = await tx.booking.groupBy({ by: ["companionId"], where: { parentId, companionId: { not: null }, status: { in: ["COMPLETED", "REPORT_SENT"] } }, _count: true });
  return new Map(rows.map((r) => [r.companionId!, r._count]));
}

/** Who the family expects: their favourite, their backup, or else whoever has come most often. */
export async function usualHelper(parentId: string, tx: Tx = db) {
  const [prefs, seen] = await Promise.all([tx.companionPreference.findMany({ where: { parentId } }), visitsWith(parentId, tx)]);
  const fav = prefs.find((p) => p.preference === "FAVORITE"), never = new Set(prefs.filter((p) => p.preference === "DO_NOT_MATCH").map((p) => p.companionId));
  const second = prefs.find((p) => p.preference === "BACKUP");
  const id = fav?.companionId ?? second?.companionId ?? [...seen].filter(([k]) => !never.has(k)).sort((a, b) => b[1] - a[1])[0]?.[0];
  return id ? tx.companionProfile.findUnique({ where: { id }, include: { user: true } }) : null;
}

/** Says in plain words why it is not the usual person. The reason itself stays between the helper and us. */
export async function whyNotUsual(tx: Tx, b: { id: string; parentId: string }, now: { id: string; user: { name: string } }) {
  const missed = await tx.bookingEvent.findFirst({ where: { bookingId: b.id, kind: "NO_SHOW" }, orderBy: { createdAt: "desc" }, include: { companion: { include: { user: true } } } });
  const who = firstName(now.user.name);
  if (missed?.companion && missed.companion.id !== now.id) return `${firstName(missed.companion.user.name)} could not come, so ${who} is coming instead.`;
  const usual = await usualHelper(b.parentId, tx);
  return usual && usual.id !== now.id ? `${firstName(usual.user.name)} usually comes, but is not free at this time. ${who} is coming instead.` : null;
}
