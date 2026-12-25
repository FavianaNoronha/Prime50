import { requireUser, route } from "@/lib/api";
import { markArrived } from "@/lib/bookings";

export const POST = route(async (_req, { id }) => { await markArrived(await requireUser("COMPANION"), id); return { ok: true }; });
