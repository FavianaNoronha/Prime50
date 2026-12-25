import { z } from "zod";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { TIER_KEYS } from "@/lib/dispatch-rules";
import { db } from "@/lib/db";

const schema = z.object({ aadhaarVerified: z.boolean(), policeVerified: z.boolean(), credentialChecked: z.boolean(), isActive: z.boolean(), tier: z.enum(TIER_KEYS), penaltyFlags: z.literal(0) }).partial();

export const PATCH = route(async (req, { id }) => {
  await requireUser("ADMIN");
  const d = await body(req, schema);
  const c = await db.companionProfile.findUnique({ where: { id } });
  if (!c) throw new HttpError(404, "Companion not found.");
  const next = { ...c, ...d };
  if (d.isActive && !(next.aadhaarVerified && next.policeVerified && next.credentialChecked)) throw new HttpError(400, "All three checks must be done before approval.");
  // Withdrawing any check also stops new assignments.
  const isActive = next.isActive && next.aadhaarVerified && next.policeVerified && next.credentialChecked;
  await db.companionProfile.update({ where: { id }, data: { ...d, isActive, ...(d.policeVerified !== undefined && { policeVerifiedAt: d.policeVerified ? new Date() : null }) } });
  return { isActive };
});
