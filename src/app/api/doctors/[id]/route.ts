import { requireUser, route } from "@/lib/api";
import { removeDoctor } from "@/lib/doctors";

export const DELETE = route(async (_req, { id }) => removeDoctor(await requireUser("PAYER", "PARENT"), id));
