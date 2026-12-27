import "server-only";
import { z } from "zod";
import type { City, Hospital, User } from "@prisma/client";
import { HttpError } from "./api";
import { CITY_KEYS, regionOf } from "./catalog";
import { db } from "./db";
import { gpsSchema } from "./gps";
import { HOSPITALS } from "./hospital-list";

/** A checked number goes out of date. After this long our desk is asked to ring again. */
export const RECHECK_DAYS = 90;
export const checked = (h: Pick<Hospital, "confirmedAt">, now = new Date()) => !!h.confirmedAt && now.getTime() - h.confirmedAt.getTime() < RECHECK_DAYS * 86400_000;

/** Our starting list goes in once. After that the desk's own changes stay. */
export async function allHospitals() {
  const have = new Set((await db.hospital.findMany({ select: { name: true } })).map((h) => h.name));
  for (const h of HOSPITALS) if (!have.has(h.name)) await db.hospital.upsert({ where: { name: h.name }, create: h, update: {} });
  return db.hospital.findMany({ orderBy: { name: "asc" } });
}
export const hospitalsNear = async (city: City) => (await allHospitals()).filter((h) => h.isActive && regionOf(h.city) === regionOf(city) && (h.confirmedAt || h.says24));

const phone = z.string().trim().regex(/^[+\d][\d\s-]{2,18}$/, "please check the number");
export const confirmSchema = z.object({ erPhone: phone, ambulancePhone: phone.optional(), spokeTo: z.string().trim().min(2, "please write who answered").max(80), hasIcu: z.enum(["yes", "no"]), hasCathLab: z.enum(["yes", "no"]), lat: gpsSchema.shape.lat.optional(), lng: gpsSchema.shape.lng.optional() });
export const addSchema = z.object({ name: z.string().trim().min(3).max(120), city: z.enum(CITY_KEYS), address: z.string().trim().min(5).max(300), lat: gpsSchema.shape.lat, lng: gpsSchema.shape.lng, sourceUrl: z.url("please paste the hospital's own web page").refine((u) => /^https?:/.test(u), "please paste the hospital's own web page") });

/** Someone at our desk rang the emergency desk, and it answered. */
export async function confirmHospital(staff: User, id: string, d: z.infer<typeof confirmSchema>) {
  if (!(await db.hospital.findUnique({ where: { id } }))) throw new HttpError(404, "That hospital is not here any more.");
  await db.hospital.update({ where: { id }, data: { erPhone: d.erPhone, ambulancePhone: d.ambulancePhone ?? null, spokeTo: d.spokeTo, hasIcu: d.hasIcu === "yes", hasCathLab: d.hasCathLab === "yes", ...(d.lat !== undefined && d.lng !== undefined && { lat: d.lat, lng: d.lng }), confirmedAt: new Date(), confirmedBy: staff.name } });
}
export async function addHospital(d: z.infer<typeof addSchema>) {
  if (await db.hospital.findUnique({ where: { name: d.name } })) throw new HttpError(409, "That hospital is already on the list.");
  return db.hospital.create({ data: { ...d, sourceSays: "Added by our desk" } });
}
