import "server-only";
import { km, type Point } from "./zones";

/** `live` is false for our own estimate, which knows nothing about today's traffic. Screens must say which one it is. */
export interface Trip { min: number; live: boolean }
const KEEP_MS = 3 * 60_000;
const cache = new Map<string, { until: number; trip: Trip }>();
let spent = { day: "", n: 0 };

/** City roads are about 1.4 times the straight line, at 20 km an hour, plus three minutes to get going. */
export const estimate = (a: Point, b: Point): Trip => ({ min: Math.max(3, Math.round(3 + (km(a, b) * 1.4 * 60) / 20)), live: false });
const at = (p: Point) => `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`;
export const liveTravel = () => !!process.env.GOOGLE_MAPS_SERVER_KEY;

/** A daily limit keeps a mistake from becoming a bill. An SOS is never held back by it. */
function allowed(n: number, urgent: boolean) {
  const day = new Date().toISOString().slice(0, 10);
  if (spent.day !== day) spent = { day, n: 0 };
  if (!urgent && spent.n + n > Number(process.env.MAPS_ROUTES_PER_DAY || 1000)) return false;
  spent.n += n;
  return true;
}

async function google(from: Point[], to: Point[]) {
  const stop = (p: Point) => ({ waypoint: { location: { latLng: { latitude: p.lat, longitude: p.lng } } } });
  const res = await fetch("https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix", {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(4000),
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": process.env.GOOGLE_MAPS_SERVER_KEY!, "X-Goog-FieldMask": "originIndex,destinationIndex,duration,condition,status" },
    body: JSON.stringify({ origins: from.map(stop), destinations: to.map(stop), travelMode: "DRIVE", routingPreference: "TRAFFIC_AWARE" }),
  });
  if (!res.ok) throw new Error(`Google Routes answered ${res.status}`);
  return (await res.json()) as { originIndex?: number; destinationIndex?: number; duration?: string; condition?: string }[];
}

/** Driving minutes from every start to every end. Without a key, or when Google does not answer, it is our estimate. */
export async function trips(from: Point[], to: Point[], { live = true, urgent = false } = {}): Promise<Trip[][]> {
  const key = (a: Point, b: Point) => `${at(a)}>${at(b)}`, now = Date.now();
  const known = (a: Point, b: Point) => { const c = cache.get(key(a, b)); return c && c.until > now ? c.trip : null; };
  if (live && liveTravel() && from.length && to.length && from.some((a) => to.some((b) => !known(a, b))) && allowed(from.length * to.length, urgent)) {
    if (cache.size > 5000) cache.clear();
    try {
      for (const r of await google(from, to)) {
        const secs = Number.parseInt(r.duration ?? "", 10);
        if (r.condition === "ROUTE_EXISTS" && Number.isFinite(secs)) cache.set(key(from[r.originIndex ?? 0], to[r.destinationIndex ?? 0]), { until: now + KEEP_MS, trip: { min: Math.max(1, Math.round(secs / 60)), live: true } });
      }
    } catch (e) { console.error("Travel times:", (e as Error).message); }
  }
  return from.map((a) => to.map((b) => (live ? known(a, b) : null) ?? estimate(a, b)));
}
