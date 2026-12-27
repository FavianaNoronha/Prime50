import { body, route } from "@/lib/api";
import { addHospital, addSchema } from "@/lib/hospitals";
import { requireStaff } from "@/lib/staff";

export const POST = route(async (req) => { await requireStaff("CUSTOMERS"); return { id: (await addHospital(await body(req, addSchema))).id }; });
