import "server-only";
import type { User } from "@prisma/client";
import { assertParent } from "./access";
import { HttpError } from "./api";
import { db } from "./db";
import { trips } from "./travel";
import { pointOf } from "./zones";

// Only the newest position is kept, never a trail, and it is wiped when the visit ends.
const STALE_MIN = 10;

export async function shareLocation(user: User, id: string, p: { lat: number; lng: number; accuracy?: number }) {
  const b = await db.booking.findFirst({ where: { id, companion: { userId: user.id } }, include: { parent: true } });
  if (!b) throw new HttpError(404, "Visit not found.");
  if (b.status !== "EN_ROUTE" && b.status !== "IN_PROGRESS") throw new HttpError(409, "Location is shared only while you are travelling or on the visit.");
  // Once they are together, the companion's position is also the member's.
  if (b.status === "IN_PROGRESS" && !b.parent.liveLocationAt) throw new HttpError(409, "The member has not agreed to be seen on the map, so sharing has stopped.");
  // Checked again in the write, so a late update cannot bring a position back after the visit ends.
  const r = await db.booking.updateMany({ where: { id, status: b.status, companionId: b.companionId }, data: { liveLat: p.lat, liveLng: p.lng, liveAccuracy: p.accuracy ?? null, liveAt: new Date() } });
  if (!r.count) throw new HttpError(409, "This visit just changed.");
  return { ok: true };
}

export async function stopLocation(user: User, id: string) {
  await db.booking.updateMany({ where: { id, companion: { userId: user.id } }, data: { liveLat: null, liveLng: null, liveAccuracy: null, liveAt: null } });
  return { ok: true };
}

export async function readLocation(user: User, id: string) {
  const b = await db.booking.findUnique({ where: { id }, include: { parent: true } });
  if (!b) throw new HttpError(404, "Booking not found.");
  await assertParent(user, b.parentId);
  const allowed = b.status === "EN_ROUTE" || (b.status === "IN_PROGRESS" && !!b.parent.liveLocationAt);
  if (!allowed || b.liveLat === null || b.liveLng === null || !b.liveAt) return { status: b.status, toHome: null, position: null };
  const at = { lat: b.liveLat, lng: b.liveLng }, home = pointOf(b.parent);
  const [[toHome]] = b.status === "EN_ROUTE" && home ? await trips([at], [home]) : [[null]];
  return { status: b.status, toHome, position: { lat: b.liveLat, lng: b.liveLng, accuracy: b.liveAccuracy, at: b.liveAt, stale: Date.now() - b.liveAt.getTime() > STALE_MIN * 60_000 } };
}
