import { body, requireUser, route } from "@/lib/api";
import { addDoctor, doctorSchema } from "@/lib/doctors";

export const POST = route(async (req, { id }) => ({ doctor: await addDoctor(await requireUser("PAYER", "PARENT"), id, await body(req, doctorSchema)) }));
