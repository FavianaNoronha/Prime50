import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { db } from "@/lib/db";

export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT");
  const parent = await assertParent(user, id);
  const { signed, signedBy } = await body(req, z.object({ signed: z.boolean(), signedBy: z.string().trim().min(2, "please type the member's name").max(80) }));
  await db.parentProfile.update({
    where: { id: parent.id },
    data: { emergencyConsentSigned: signed, emergencyConsentAt: signed ? new Date() : null, emergencyConsentBy: signed ? signedBy : null },
  });
  return { signed };
});
