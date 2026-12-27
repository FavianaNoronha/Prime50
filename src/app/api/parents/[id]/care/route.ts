import { body, requireUser, route } from "@/lib/api";
import { careSchema, saveCare } from "@/lib/doctors";

export const PATCH = route(async (req, { id }) => saveCare(await requireUser("PAYER", "PARENT"), id, await body(req, careSchema)));
