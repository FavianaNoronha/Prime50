import "server-only";
import type { City } from "@prisma/client";
import { CITIES } from "./catalog";
import { AREA_AT, type Point } from "./zones";

export interface Found { id: string; text: string; at?: Point }
const key = () => process.env.GOOGLE_MAPS_SERVER_KEY;
const ask = (path: string, mask: string, body?: unknown) => fetch(`https://places.googleapis.com/v1/${path}`, {
  method: body ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(4000), headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key()!, "X-Goog-FieldMask": mask }, body: body ? JSON.stringify(body) : undefined,
}).then((r) => { if (!r.ok) throw new Error(`Google Places answered ${r.status}`); return r.json(); });

/** Societies and buildings from Google when a key is set. Without one, only the areas we already know. */
export async function findPlaces(q: string, city: City, session: string): Promise<{ simulated: boolean; found: Found[] }> {
  if (key()) {
    try {
      const c = AREA_AT[city];
      const d = (await ask("places:autocomplete", "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text", { input: q, sessionToken: session, includedRegionCodes: ["in"], locationBias: { circle: { center: { latitude: c.lat, longitude: c.lng }, radius: 15_000 } } })) as { suggestions?: { placePrediction?: { placeId: string; text: { text: string } } }[] };
      return { simulated: false, found: (d.suggestions ?? []).flatMap((s) => (s.placePrediction ? [{ id: s.placePrediction.placeId, text: s.placePrediction.text.text }] : [])).slice(0, 5) };
    } catch (e) { console.error("Places:", (e as Error).message); }
  }
  const word = q.toLowerCase();
  return { simulated: true, found: (Object.keys(AREA_AT) as City[]).filter((k) => CITIES[k].label.toLowerCase().includes(word)).map((k) => ({ id: k, text: `${CITIES[k].label}, middle of the area`, at: AREA_AT[k] })).slice(0, 5) };
}

export async function placeAt(id: string, session: string): Promise<{ at: Point; pincode: string | null } | null> {
  if (!key()) return null;
  const d = (await ask(`places/${encodeURIComponent(id)}?sessionToken=${encodeURIComponent(session)}`, "location,addressComponents")) as { location?: { latitude: number; longitude: number }; addressComponents?: { longText: string; types: string[] }[] };
  return d.location ? { at: { lat: d.location.latitude, lng: d.location.longitude }, pincode: d.addressComponents?.find((c) => c.types.includes("postal_code"))?.longText ?? null } : null;
}
