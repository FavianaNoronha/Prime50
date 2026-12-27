import { requireUser, route } from "@/lib/api";
import { submitApplication } from "@/lib/helper";

export const POST = route(async () => { await submitApplication(await requireUser("COMPANION")); });
