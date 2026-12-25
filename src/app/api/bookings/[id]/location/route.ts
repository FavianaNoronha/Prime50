import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { gpsSchema } from "@/lib/gps";
import { readLocation, shareLocation, stopLocation } from "@/lib/live-location";

export const GET = route(async (_req, { id }) => readLocation(await requireUser("PAYER", "PARENT", "ADMIN"), id));
export const POST = route(async (req, { id }) => shareLocation(await requireUser("COMPANION"), id, await body(req, gpsSchema.extend({ accuracy: z.number().min(0).max(100_000).optional() }))));
export const DELETE = route(async (_req, { id }) => stopLocation(await requireUser("COMPANION"), id));
