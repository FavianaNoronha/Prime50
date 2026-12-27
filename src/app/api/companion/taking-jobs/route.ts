import { z } from "zod";
import { HttpError, body, rateLimit, requireUser, route } from "@/lib/api";
import { mine } from "@/lib/helper";
import { setTakingJobs } from "@/lib/offers";

export const PATCH = route(async (req) => {
  const user = await requireUser("COMPANION");
  rateLimit(`taking:${user.id}`, 20, 60_000);
  const { on } = await body(req, z.object({ on: z.boolean() }));
  if (on && !(await mine(user)).isActive) throw new HttpError(403, "Our desk has to finish your checks first.");
  await setTakingJobs(user, on);
  return { on };
});
