import { body, requireUser, route } from "@/lib/api";
import { saveEvent } from "@/lib/clubs";
import { eventSchema } from "@/lib/event-schema";

export const POST = route(async (req) => {
  await requireUser("ADMIN");
  return { event: await saveEvent(await body(req, eventSchema)) };
});
