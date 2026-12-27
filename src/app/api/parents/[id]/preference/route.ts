import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { setPreference } from "@/lib/reviews";

const schema = z.object({ companionId: z.string(), preference: z.enum(["NEUTRAL", "FAVORITE", "BACKUP", "DO_NOT_MATCH"]), privateReason: z.string().trim().max(500).optional() });

export const PUT = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT");
  const d = await body(req, schema);
  return setPreference(user, id, d.companionId, d.preference, d.privateReason);
});
