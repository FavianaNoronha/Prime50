import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { markPaidBack, removeExpense } from "@/lib/expenses";

export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT");
  const { paidBack } = await body(req, z.object({ paidBack: z.boolean() }));
  await markPaidBack(user, id, paidBack);
  return { paidBack };
});
export const DELETE = route(async (_req, { id }) => { await removeExpense(await requireUser("COMPANION"), id); return { ok: true }; });
