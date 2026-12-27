import { z } from "zod";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff";
import { mayOpen } from "@/lib/staff-rules";

const schema = z.object({
  companyName: z.string().trim().min(2).max(120), contactEmail: z.email(),
  benefitCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{4,30}$/, "use 4 to 30 letters, numbers or dashes"),
  seatsTotal: z.number().int().min(1).max(100000), discountPercent: z.number().int().min(1).max(100),
});

export const GET = route(async () => {
  const user = await requireUser("ADMIN", "HR_ADMIN");
  return { accounts: await db.corporateAccount.findMany({ where: mayOpen(user, "MONEY") ? {} : { id: user.corporateAccountId ?? "none" } }) };
});

export const POST = route(async (req) => {
  await requireStaff("MONEY");
  const d = await body(req, schema);
  if (await db.corporateAccount.findUnique({ where: { benefitCode: d.benefitCode } })) throw new HttpError(409, "That code is already in use.");
  await db.corporateAccount.create({ data: d });
  return { ok: true };
});
