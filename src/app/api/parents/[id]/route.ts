import { requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";

/** One member's profile. Anyone outside the family gets a 403. */
export const GET = route(async (_req, { id }) => ({ parent: await assertParent(await requireUser(), id) }));
