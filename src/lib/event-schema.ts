import { z } from "zod";
import { CITY_KEYS } from "./catalog";
import { fromIst } from "./format";

export const eventSchema = z.object({
  city: z.enum(CITY_KEYS), title: z.string().trim().min(3, "please give it a name").max(100), category: z.string().trim().min(2).max(40),
  description: z.string().trim().max(500).optional(), date: z.iso.date("please choose a date"), time: z.string().regex(/^\d{2}:\d{2}$/, "please choose a time"),
  location: z.string().trim().min(3, "please say where").max(160), maxCapacity: z.coerce.number().int().min(1).max(500).nullish(), hostId: z.string().nullish(),
}).transform(({ date, time, ...d }) => ({ ...d, hostId: d.hostId || null, maxCapacity: d.maxCapacity ?? null, eventDate: fromIst(date, time) }));
