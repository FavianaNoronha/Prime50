import { z } from "zod";
import { body, route } from "@/lib/api";
import { setWorkType } from "@/lib/pay";
import { requireOwner } from "@/lib/staff";

const schema = z.object({ workType: z.enum(["FLEXIBLE", "GUARANTEED"]), from: z.iso.date("please choose the first day").optional() });
/** A guarantee commits the company to a monthly sum, so only an owner gives one. */
export const PATCH = route(async (req, { id }) => { const staff = await requireOwner(), d = await body(req, schema); await setWorkType(staff, id, d.workType, d.from); });
