import { z } from "zod";
import { body, route } from "@/lib/api";
import { setLevel } from "@/lib/pay";
import { LEVEL_KEYS } from "@/lib/pay-rules";
import { requireStaff } from "@/lib/staff";

const schema = z.object({ level: z.enum(LEVEL_KEYS), reason: z.string().trim().min(5, "please say why, so they understand").max(300) });
export const PATCH = route(async (req, { id }) => { const staff = await requireStaff("MONEY"), d = await body(req, schema); await setLevel(staff, id, d.level, d.reason); });
