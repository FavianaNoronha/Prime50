import { requireUser, route } from "@/lib/api";
import { answerRequest } from "@/lib/visit-requests";

/** "Not now". Saying yes is booking the visit. */
export const PATCH = route(async (_req, { id }) => { await answerRequest(await requireUser("PAYER"), id); return { ok: true }; });
