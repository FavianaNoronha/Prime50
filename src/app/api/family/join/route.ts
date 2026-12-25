import { z } from "zod";
import { body, rateLimit, requireUser, route } from "@/lib/api";
import { acceptInvite } from "@/lib/circle";

export const POST = route(async (req) => {
  const user = await requireUser("PAYER");
  rateLimit(`join:${user.id}`, 10, 60_000);
  const { code } = await body(req, z.object({ code: z.string().regex(/^[A-Z0-9]{10}$/i, "that link is not complete") }));
  return acceptInvite(user, code);
});
