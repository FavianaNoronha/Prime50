import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { cancelBooking, quoteCancel } from "@/lib/bookings";

// The timing reasons (early, late, last minute) are always worked out here, never taken from the browser.
const reason = z.enum(["MEDICAL_EMERGENCY_WAIVER", "COMPANION_NO_SHOW", "PARENT_REFUSED_AT_DOOR"]).optional();

/** What it would cost to cancel now. */
export const GET = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT", "ADMIN", "COMPANION");
  return quoteCancel(user, id, reason.parse(new URL(req.url).searchParams.get("reason") ?? undefined));
});

export const POST = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT", "ADMIN", "COMPANION");
  return cancelBooking(user, id, await body(req, z.object({ reason, expectFee: z.number().int().min(0).optional(), note: z.string().trim().max(300).optional() })));
});
