import { body, requireUser, route } from "@/lib/api";
import { addLeave, leaveSchema } from "@/lib/helper";

export const POST = route(async (req) => addLeave(await requireUser("COMPANION"), await body(req, leaveSchema)));
