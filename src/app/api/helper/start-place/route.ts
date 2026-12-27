import { body, requireUser, route } from "@/lib/api";
import { gpsSchema } from "@/lib/gps";
import { setBase } from "@/lib/helper";

export const PATCH = route(async (req) => { await setBase(await requireUser("COMPANION"), await body(req, gpsSchema)); });
export const DELETE = route(async () => { await setBase(await requireUser("COMPANION"), null); });
