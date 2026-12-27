import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { setArrival } from "@/lib/bookings";

export const PATCH = route(async (req, { id }) => setArrival(await requireUser("COMPANION"), id, (await body(req, z.object({ minutes: z.number().int().min(5).max(240) }))).minutes));
