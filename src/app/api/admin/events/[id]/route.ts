import { z } from "zod";
import { body, route } from "@/lib/api";
import { cancelForWeather, moveForWeather, saveEvent } from "@/lib/clubs";
import { eventSchema } from "@/lib/event-schema";
import { fromIst } from "@/lib/format";
import { requireStaff } from "@/lib/staff";

export const PUT = route(async (req, { id }) => {
  await requireStaff("CUSTOMERS");
  return { event: await saveEvent(await body(req, eventSchema), id) };
});

/** Rain: one press moves the event by a week, or cancels it, and tells everyone who signed up. */
export const PATCH = route(async (req, { id }) => {
  await requireStaff("CUSTOMERS");
  const d = await body(req, z.object({ weather: z.enum(["move", "cancel"]), date: z.iso.date().optional(), time: z.string().regex(/^\d{2}:\d{2}$/).optional() }));
  if (d.weather === "cancel") return cancelForWeather(id);
  return moveForWeather(id, d.date && d.time ? fromIst(d.date, d.time) : undefined);
});
