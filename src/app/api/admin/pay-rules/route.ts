import { body, route } from "@/lib/api";
import { saveRules } from "@/lib/pay";
import { rulesSchema } from "@/lib/pay-rules";
import { requireOwner } from "@/lib/staff";

export const PUT = route(async (req) => saveRules(await requireOwner(), await body(req, rulesSchema)));
