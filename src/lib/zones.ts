// Where we work, and simple map sums. No database access, so it can be unit tested and used on screens.
import type { City } from "@prisma/client";
import { CITIES } from "./catalog";

export interface Point { lat: number; lng: number }
/** The middle of each launch area. */
export const AREA_AT: Record<City, Point> = {
  NORTH_GOA_PANJIM_PORVORIM: { lat: 15.51, lng: 73.83 }, NORTH_GOA_MAPUSA: { lat: 15.59, lng: 73.81 }, SOUTH_GOA_MARGAO: { lat: 15.27, lng: 73.96 },
  MNG_CENTRAL: { lat: 12.87, lng: 74.84 }, MNG_BC_ROAD: { lat: 12.88, lng: 75.03 }, UDUPI: { lat: 13.34, lng: 74.75 },
  HYD_GACHIBOWLI: { lat: 17.4436, lng: 78.352 }, HYD_KONDAPUR: { lat: 17.4588, lng: 78.3731 }, HYD_SECUNDERABAD: { lat: 17.44, lng: 78.5 },
};
/** The first area. A home here needs an exact pin inside the circle. Raise the radius to grow. */
export const PILOT = { city: "HYD_GACHIBOWLI" as City, name: "Gachibowli", radiusKm: 3, families: 25, busyPercent: 65 };
/** Further than this from the chosen area, the pin or the area is a mistake. */
const FAR_KM = 40;

/** Kilometres in a straight line. Never shown as a travel distance. */
export function km(a: Point, b: Point) {
  const r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}
export const inPilot = (p: Point) => km(p, AREA_AT[PILOT.city]) <= PILOT.radiusKm;

/** Why this home cannot be served yet, or null. Only the first area insists on a pin. */
export function placeProblem(city: City, pin: Point | null): { kind: "missing" | "far" | "outside"; text: string } | null {
  if (!pin) return city === PILOT.city ? { kind: "missing", text: `Please put a pin on the home, so a companion can find the right door in ${PILOT.name}.` } : null;
  if (km(pin, AREA_AT[city]) > FAR_KM) return { kind: "far", text: `This pin is a long way from ${CITIES[city].label}. Please move it, or choose another area.` };
  if (city === PILOT.city && !inPilot(pin)) return { kind: "outside", text: `We are live within ${PILOT.radiusKm} km of ${PILOT.name}, and this home is just outside. We are expanding next to it.` };
  return null;
}

/** Where a row that keeps lat and lng is, or null. */
export const pointOf = (p: { lat: number | null; lng: number | null } | null | undefined): Point | null => (p && p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng } : null);
/** About 100 metres, enough for travel times and not enough to name a house. */
export const roughly = (p: Point): Point => ({ lat: Math.round(p.lat * 1000) / 1000, lng: Math.round(p.lng * 1000) / 1000 });
export const mapLink = (p: Point) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
export const wayLink = (to: Point, from?: Point | null) => `https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}${from ? `&origin=${from.lat},${from.lng}` : ""}&travelmode=driving`;
