import { z } from "zod";
import { body, rateLimit, route } from "@/lib/api";
import { CITY_KEYS } from "@/lib/catalog";
import { db } from "@/lib/db";

const schema = z.object({
  city: z.enum(CITY_KEYS), pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "a pincode has six numbers"),
  phone: z.string().transform((s) => s.replace(/[\s-]/g, "")).refine((s) => /^\+?\d{10,15}$/.test(s), "please check the phone number"),
});
/** Only the pincode and a phone number, never the pin itself. */
export const POST = route(async (req) => {
  const d = await body(req, schema);
  rateLimit("area-wait", 20, 60_000);
  await db.areaWait.upsert({ where: { pincode_phone: { pincode: d.pincode, phone: d.phone } }, create: d, update: {} });
});
