import { z } from "zod";
import { assertParent } from "@/lib/access";
import { body, rateLimit, requireUser, route } from "@/lib/api";
import { invite } from "@/lib/circle";

const on = z.boolean().optional();
const schema = z.object({
  parentId: z.string(), name: z.string().trim().min(2, "please enter their name").max(80), relation: z.string().trim().min(2).max(40),
  seeVisits: on, seeHealth: on, seeDocuments: on, seeSpending: on, getAlerts: on,
});

/** Invites a relative. The link is shown once, for the person to send themselves. */
export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  rateLimit(`invite:${user.id}`, 20, 3600_000);
  const { parentId, ...d } = await body(req, schema);
  return invite(user, await assertParent(user, parentId), d);
});
