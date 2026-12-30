import { z } from "zod";
import { ServiceType } from "@prisma/client";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { assertParent, parentScope } from "@/lib/access";
import { createBooking } from "@/lib/bookings";
import { db } from "@/lib/db";
import { RIDE_KEYS, VEHICLE_KEYS } from "@/lib/rides";
import { fromIst } from "@/lib/format";
import { answerRequest } from "@/lib/visit-requests";

const schema = z.object({
  parentId: z.string(),
  serviceType: z.enum(ServiceType),
  date: z.iso.date("please choose a date"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "please choose a time"),
  hospitalOrLocation: z.string().trim().min(3, "please say where").max(160),
  doctorName: z.string().trim().max(80).optional(),
  ride: z.enum(RIDE_KEYS).optional(),
  vehicle: z.enum(VEHICLE_KEYS).optional(),
  specialNotes: z.string().trim().max(500).optional(),
  /** The member's own request that this visit answers. */
  requestId: z.string().optional(),
  payWith: z.enum(["credit", "checkout", "later"]),
  benefitCode: z.string().trim().max(40).optional(),
});

export const GET = route(async (req) => {
  const user = await requireUser();
  const parentId = new URL(req.url).searchParams.get("parentId");
  if (parentId) await assertParent(user, parentId);
  const where = parentId ? { parentId } : user.role === "COMPANION" ? { companion: { userId: user.id } } : { parent: parentScope(user) };
  return { bookings: await db.booking.findMany({ where, orderBy: { scheduledAt: "desc" }, take: 100 }) };
});

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const { date, time, requestId, ...d } = await body(req, schema);
  const scheduledAt = fromIst(date, time);
  if (Number.isNaN(scheduledAt.getTime())) throw new HttpError(400, "Please choose a valid date and time.");
  const booking = await createBooking(user, { ...d, scheduledAt });
  if (requestId) await answerRequest(user, requestId, d.parentId, booking.id);
  return { booking };
});
