import { body, requireUser, route } from "@/lib/api";
import { hoursSchema, setHours, setSlots, slotsSchema } from "@/lib/helper";

export const PATCH = route(async (req) => { await setHours(await requireUser("COMPANION"), await body(req, hoursSchema)); });
/** The slots someone chose, as weekday-slot. */
export const PUT = route(async (req) => { await setSlots(await requireUser("COMPANION"), (await body(req, slotsSchema)).picks); });
