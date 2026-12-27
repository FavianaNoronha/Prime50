import { z } from "zod";
import { body, rateLimit, requireUser, route } from "@/lib/api";
import { closeCase, handCase, writeToCase } from "@/lib/cases";
import { requireStaff } from "@/lib/staff";

/** Writes a message, from the person or from our desk. */
export const POST = route(async (req, { id }) => {
  const user = await requireUser();
  rateLimit(`case:${user.id}`, 30, 10 * 60_000);
  await writeToCase(user, id, (await body(req, z.object({ text: z.string().trim().min(2, "please write a few words").max(2000) }))).text);
});
/** The person closes it, or our desk hands it to someone else. */
export const PATCH = route(async (req, { id }) => {
  const user = await requireUser(), d = await body(req, z.object({ close: z.literal(true) }).or(z.object({ ownerId: z.string() })));
  if ("close" in d) await closeCase(user, id); else await handCase(await requireStaff(), id, d.ownerId);
});
