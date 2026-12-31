import { notifyOps } from "./notifications";

/** The place a fault happened, without ids, invite codes or anything after a question mark. */
export const placeOf = (method: string, path: string) => `${method} ${path.split("?")[0].split("/").map((p) => (p.length > 20 || /^[\w-]*\d[\w-]*$/.test(p) ? "…" : p)).join("/")}`;

const HOUR = 60 * 60_000;
export const quiet = (told: Map<string, number>, place: string, now: number) => { if (now - (told.get(place) ?? -HOUR) < HOUR) return true; told.set(place, now); return false; };

/** Tells the desk that a page or button failed, at most once an hour for each place. It never says who was using it or what they typed. */
export async function tellFault(method: string, path: string) {
  const g = globalThis as { __p50faults?: Map<string, number> }, place = placeOf(method, path);
  if (quiet((g.__p50faults ??= new Map()), place, Date.now())) return;
  try { await notifyOps(`Something in the app is not working: ${place}. The server log has the details.`); } catch (e) { console.error("The desk could not be told about a fault", e); }
}
