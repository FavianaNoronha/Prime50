import { z } from "zod";
import { BookingStatus } from "@prisma/client";
import { HttpError, body, rateLimit, requireUser, route } from "@/lib/api";
import { moveBooking } from "@/lib/bookings";
import { assignCompanion } from "@/lib/dispatch-engine";
import { mayOpen } from "@/lib/staff-rules";

const schema = z.object({
  status: z.enum(BookingStatus),
  companionId: z.string().optional(),
  gps: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
  etaMin: z.number().int().min(5).max(240).optional(),
  code: z.string().regex(/^\d{4}$/, "the start code has four digits").optional(),
});

export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT", "COMPANION", "ADMIN");
  const { status, companionId, gps, etaMin, code } = await body(req, schema);
  if (code) rateLimit(`start-code:${id}`, 5, 10 * 60_000);
  if (status === "ASSIGNED") {
    if (!mayOpen(user, "CUSTOMERS") || !companionId) throw new HttpError(403, "Only the ops desk can assign a companion.");
    await assignCompanion(id, companionId);
  } else if (status === "REPORT_SENT") {
    throw new HttpError(400, "A visit is closed by publishing its report.");
  } else await moveBooking(user, id, status, gps, { etaMin, code });
  return { status };
});
