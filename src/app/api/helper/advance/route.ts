import { requireUser, route } from "@/lib/api";
import { askAdvance } from "@/lib/payouts";

export const POST = route(async () => askAdvance(await requireUser("COMPANION")));
