import { z } from "zod";
import { HttpError, body, route } from "@/lib/api";
import { TIER_KEYS } from "@/lib/dispatch-rules";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff";
import { BRAND } from "@/lib/catalog";
import { firstName } from "@/lib/format";
import { stillApplying, whyNotYet } from "@/lib/helper";
import { notifyOther } from "@/lib/notifications";
import { runOffers } from "@/lib/offers";
import { contactOf } from "@/lib/phone";

const schema = z.object({ aadhaarVerified: z.boolean(), policeVerified: z.boolean(), credentialChecked: z.boolean(), isActive: z.boolean(), tier: z.enum(TIER_KEYS), penaltyFlags: z.literal(0) }).partial();

export const PATCH = route(async (req, { id }) => {
  await requireStaff("HELPERS");
  const d = await body(req, schema);
  const c = await db.companionProfile.findUnique({ where: { id } });
  if (!c) throw new HttpError(404, "Companion not found.");
  const next = { ...c, ...d };
  if (d.isActive && !(next.aadhaarVerified && next.policeVerified && next.credentialChecked)) throw new HttpError(400, "All three checks must be done before approval.");
  const first = !!d.isActive && stillApplying(c), missing = first ? await whyNotYet(next) : [];
  if (missing.length) throw new HttpError(400, `Still needed: ${missing.join(", ")}.`);
  // Withdrawing any check also stops new assignments.
  const isActive = next.isActive && next.aadhaarVerified && next.policeVerified && next.credentialChecked;
  await db.companionProfile.update({ where: { id }, data: { ...d, isActive, ...(first && { approvedAt: new Date(), takingJobs: true }), ...(d.policeVerified !== undefined && { policeVerifiedAt: d.policeVerified ? new Date() : null, policeExpiresAt: null }) } });
  if (first) { const u = await db.user.findUniqueOrThrow({ where: { id: c.userId } }); await notifyOther(contactOf(u), `Welcome to ${BRAND}, ${firstName(u.name)}. You are approved, and jobs near you will show up in the app.`); await runOffers(); }
  return { isActive };
});
