import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { emergencyVault, escalateEmergency } from "@/lib/escalation-engine";
import { gpsSchema } from "@/lib/gps";

export const POST = route(async (req, { id }) => {
  const user = await requireUser("COMPANION");
  const d = await body(req, z.object({ reason: z.string().trim().min(3, "say in a few words what happened").max(200), gps: gpsSchema.optional() }));
  return escalateEmergency(user, id, d.reason, d.gps);
});

/** The emergency papers, once the visit has been escalated. */
export const GET = route(async (_req, { id }) => emergencyVault(await requireUser("COMPANION"), id));
