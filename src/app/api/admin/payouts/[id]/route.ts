import { z } from "zod";
import { HttpError, body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { openBank } from "@/lib/helper";
import { markSent } from "@/lib/payouts";
import { noteLook, requireStaff } from "@/lib/staff";

/** Opens the bank details for one payout. Each look is written down. */
export const POST = route(async (_req, { id }) => {
  const staff = await requireStaff("MONEY");
  const p = await db.payout.findUnique({ where: { id }, include: { companion: { include: { bank: true } } } });
  if (!p?.companion.bank) throw new HttpError(404, "There are no bank details for this payout.");
  await noteLook(staff, "MONEY", "Bank details", p.companionId);
  return { bank: openBank(p.companion.bank.sealed) };
});
export const PATCH = route(async (req, { id }) => {
  await markSent(await requireStaff("MONEY"), id, (await body(req, z.object({ reference: z.string().trim().min(4, "please type the reference from your bank").max(60) }))).reference);
});
