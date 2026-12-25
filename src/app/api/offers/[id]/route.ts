import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { acceptOffer, declineOffer } from "@/lib/offers";

export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("COMPANION");
  const { accept } = await body(req, z.object({ accept: z.boolean() }));
  if (accept) return acceptOffer(user, id);
  await declineOffer(user, id);
  return { ok: true };
});
