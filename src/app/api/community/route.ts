import { z } from "zod";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { db } from "@/lib/db";

export const GET = route(async () => {
  await requireUser();
  return { events: await db.communityEvent.findMany({ where: { eventDate: { gt: new Date() } }, orderBy: { eventDate: "asc" } }) };
});

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const { eventId, going } = await body(req, z.object({ eventId: z.string(), going: z.boolean() }));
  await db.$transaction(async (tx) => {
    const event = await tx.communityEvent.findUnique({ where: { id: eventId } });
    if (!event || event.eventDate < new Date()) throw new HttpError(404, "That event has finished.");
    const key = { eventId_userId: { eventId, userId: user.id } };
    const had = await tx.eventRsvp.findUnique({ where: key });
    if (going === !!had) return;
    if (going) await tx.eventRsvp.create({ data: { eventId, userId: user.id } });
    else await tx.eventRsvp.delete({ where: key });
    await tx.communityEvent.update({ where: { id: eventId }, data: { rsvpCount: { increment: going ? 1 : -1 } } });
  });
  return { going };
});
