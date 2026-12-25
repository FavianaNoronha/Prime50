import { z } from "zod";
import { body, rateLimit, requireUser, route } from "@/lib/api";
import { setTakingJobs } from "@/lib/offers";

export const PATCH = route(async (req) => {
  const user = await requireUser("COMPANION");
  rateLimit(`taking:${user.id}`, 20, 60_000);
  const { on } = await body(req, z.object({ on: z.boolean() }));
  await setTakingJobs(user, on);
  return { on };
});
