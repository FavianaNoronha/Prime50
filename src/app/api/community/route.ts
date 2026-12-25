import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { setRsvp } from "@/lib/clubs";
import { db } from "@/lib/db";

export const GET = route(async () => {
  await requireUser();
  return { events: await db.communityEvent.findMany({ where: { eventDate: { gt: new Date() }, cancellationReason: null }, orderBy: { eventDate: "asc" } }) };
});

/** Signing up for a full event joins the waiting list. */
export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const { eventId, going } = await body(req, z.object({ eventId: z.string(), going: z.boolean() }));
  return setRsvp(user, eventId, going);
});
