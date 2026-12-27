import { requireUser, route } from "@/lib/api";
import { dropLeave } from "@/lib/helper";

export const DELETE = route(async (_req, { id }) => { await dropLeave(await requireUser("COMPANION"), id); });
