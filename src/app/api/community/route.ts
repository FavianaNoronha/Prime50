import { z } from "zod";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { setRsvp } from "@/lib/clubs";
import { db } from "@/lib/db";
import { isOn } from "@/lib/switches";

export const GET = route(async () => {
  await requireUser();
  const events = await db.communityEvent.findMany({ where: { eventDate: { gt: new Date() }, cancellationReason: null }, orderBy: { eventDate: "asc" } });
  const on = await Promise.all(events.map((e) => isOn("clubs", e.city)));
  return { events: events.filter((_, i) => on[i]) };
});

/** Signing up for a full event joins the waiting list. */
export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const { eventId, going } = await body(req, z.object({ eventId: z.string(), going: z.boolean() }));
  // Leaving an event always works.
  if (going && !(await isOn("clubs", (await db.communityEvent.findUnique({ where: { id: eventId } }))?.city ?? null))) throw new HttpError(404, "This is not switched on yet.");
  return setRsvp(user, eventId, going);
});
