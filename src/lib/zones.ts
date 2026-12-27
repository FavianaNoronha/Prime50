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
/** Three pods, opened one after another. Set `open` to true to take sign-ups there. Until then people can join its waiting list. */
export interface Pod { key: string; name: string; wave: number; open: boolean; cities: City[]; centres: { name: string; at: Point }[]; pincodes: string[]; note: string }
export const PODS: Pod[] = [
  {
    key: "HYD", name: "Hyderabad IT corridor", wave: 1, open: true, cities: ["HYD_GACHIBOWLI", "HYD_KONDAPUR"], pincodes: ["500032", "500084", "500081"],
    centres: [{ name: "Gachibowli", at: AREA_AT.HYD_GACHIBOWLI }, { name: "Kondapur", at: AREA_AT.HYD_KONDAPUR }, { name: "HITEC City", at: { lat: 17.4474, lng: 78.3762 } }, { name: "Madhapur", at: { lat: 17.4483, lng: 78.3915 } }],
    note: "Office traffic is heaviest from 9 to 11 in the morning and 6 to 9 in the evening. Gated societies need the helper's name before they open the gate.",
  },
  {
    key: "MNG", name: "Mangalore core", wave: 2, open: false, cities: ["MNG_CENTRAL"], pincodes: ["575001", "575002"], centres: [{ name: "Hampankatta", at: { lat: 12.8698, lng: 74.843 } }],
    note: "Inner roads are narrow and parking is hard near State Bank and Hampankatta, so a helper often reaches the home quicker on their own two-wheeler. Members never ride on it.",
  },
  {
    key: "GOA", name: "North Goa", wave: 3, open: false, cities: ["NORTH_GOA_MAPUSA"], pincodes: ["403507", "403516", "403509"],
    centres: [{ name: "Mapusa", at: AREA_AT.NORTH_GOA_MAPUSA }, { name: "Calangute", at: { lat: 15.5439, lng: 73.7553 } }, { name: "Anjuna", at: { lat: 15.5736, lng: 73.7407 } }],
    note: "Tourist traffic is heavy from November to February and at weekends, and many villas have no house number. 108 may take people to the nearest government hospital, so say so if the family wants a private one.",
  },
];
/** A home must be within this distance of one of the pod's centres. */
export const RADIUS_KM = 3;
/** When a pod is full enough to open the next one. */
export const GROW = { families: 25, busyPercent: 65 };
export const podOf = (city: City) => PODS.find((p) => p.cities.includes(city)) ?? null;
/** Only an open pod takes new members. Members who are already with us keep their visits wherever they live. */
export const takesMembers = (city: City) => !!podOf(city)?.open;
/** Further than this from the chosen area, the pin or the area is a mistake. */
const FAR_KM = 40;

/** Kilometres in a straight line. Never shown as a travel distance. */
export function km(a: Point, b: Point) {
  const r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}
export const inPod = (pod: Pod, p: Point) => pod.centres.some((c) => km(p, c.at) <= RADIUS_KM);
const names = (pod: Pod) => pod.centres.map((c) => c.name).join(", ").replace(/, ([^,]*)$/, " and $1");

/** Why this home cannot be served yet, or null. `joining` is false for a member we already have, who may move their pin. */
export function placeProblem(city: City, pin: Point | null, joining = true): { kind: "missing" | "far" | "outside" | "later"; text: string } | null {
  const pod = podOf(city);
  if (joining && !pod?.open) return { kind: "later", text: `We are not open in ${CITIES[city].label} yet. We start in ${PODS.filter((p) => p.open).map(names).join(", ")}.` };
  if (!pin) return joining ? { kind: "missing", text: `Please put a pin on the home, so a companion can find the right door in ${CITIES[city].label}.` } : null;
  if (km(pin, AREA_AT[city]) > FAR_KM) return { kind: "far", text: `This pin is a long way from ${CITIES[city].label}. Please move it, or choose another area.` };
  if (pod?.open && !inPod(pod, pin)) return { kind: "outside", text: `We are live within ${RADIUS_KM} km of ${names(pod)}, and this home is just outside. We are expanding next to it.` };
  return null;
}

/** Where a row that keeps lat and lng is, or null. */
export const pointOf = (p: { lat: number | null; lng: number | null } | null | undefined): Point | null => (p && p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng } : null);
/** About 100 metres, enough for travel times and not enough to name a house. */
export const roughly = (p: Point): Point => ({ lat: Math.round(p.lat * 1000) / 1000, lng: Math.round(p.lng * 1000) / 1000 });
export const mapLink = (p: Point) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
export const wayLink = (to: Point, from?: Point | null) => `https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}${from ? `&origin=${from.lat},${from.lng}` : ""}&travelmode=driving`;
