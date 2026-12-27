import { z } from "zod";
import { HttpError, body, rateLimit, route } from "@/lib/api";
import { CITY_KEYS } from "@/lib/catalog";
import { findPlaces, placeAt } from "@/lib/places";

const session = z.string().regex(/^[\w-]{8,64}$/);
const schema = z.union([z.object({ q: z.string().trim().min(3, "please type at least three letters").max(120), city: z.enum(CITY_KEYS), session }), z.object({ id: z.string().min(3).max(300), session })]);
/** Open to people who are still signing up. What they type goes in the body, so it never lands in an address or a log. */
export const POST = route(async (req) => {
  const d = await body(req, schema);
  rateLimit("places", 60, 60_000);
  if ("q" in d) return findPlaces(d.q, d.city, d.session);
  const p = await placeAt(d.id, d.session).catch(() => null);
  if (!p) throw new HttpError(404, "That place could not be opened. Please move the pin by hand.");
  return p;
});
