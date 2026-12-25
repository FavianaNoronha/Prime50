import { requireUser, route } from "@/lib/api";
import { welfareCheck } from "@/lib/escalation-engine";

export const POST = route(async (_req, { id }) => welfareCheck(await requireUser("PAYER"), id));
