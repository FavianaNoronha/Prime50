import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { changeRide } from "@/lib/bookings";
import { RIDE_KEYS, VEHICLE_KEYS } from "@/lib/rides";

const schema = z.object({ ride: z.enum(RIDE_KEYS), vehicle: z.enum(VEHICLE_KEYS).optional() });
export const PATCH = route(async (req, { id }) => changeRide(await requireUser("PAYER", "PARENT"), id, await body(req, schema)));
