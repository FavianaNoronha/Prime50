import { body, route } from "@/lib/api";
import { saveEvent } from "@/lib/clubs";
import { eventSchema } from "@/lib/event-schema";
import { requireStaff } from "@/lib/staff";

export const POST = route(async (req) => {
  await requireStaff("CUSTOMERS");
  return { event: await saveEvent(await body(req, eventSchema)) };
});
