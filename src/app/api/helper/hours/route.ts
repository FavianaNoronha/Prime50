import { body, requireUser, route } from "@/lib/api";
import { hoursSchema, setHours } from "@/lib/helper";

export const PATCH = route(async (req) => { await setHours(await requireUser("COMPANION"), await body(req, hoursSchema)); });
