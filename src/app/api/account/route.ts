import { z } from "zod";
import { body, rateLimit, requireUser, route } from "@/lib/api";
import { deleteAccount } from "@/lib/account";
import { endSession } from "@/lib/auth";

export const DELETE = route(async (req) => {
  const user = await requireUser();
  rateLimit(`delete:${user.id}`, 6, 60_000);
  await deleteAccount(user, (await body(req, z.object({ password: z.string().max(200).default("") }))).password);
  await endSession();
  return { ok: true };
});
