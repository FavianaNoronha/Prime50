import type { User } from "@prisma/client";
import { z } from "zod";
import { HttpError, body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { removeUpload } from "@/lib/storage";
import { requireStaff } from "@/lib/staff";
import { mayOpen } from "@/lib/staff-rules";

/** Letters from customers and job applications are for different people. */
const mine = async (user: User, id: string) => {
  const e = await db.enquiry.findUnique({ where: { id } });
  if (!e || !mayOpen(user, e.kind === "CAREER" ? "HELPERS" : "CUSTOMERS")) throw new HttpError(404, "We could not find that message.");
};

export const PATCH = route(async (req, { id }) => {
  const user = await requireStaff("CUSTOMERS", "HELPERS");
  await mine(user, id);
  const { answered } = await body(req, z.object({ answered: z.boolean() }));
  await db.enquiry.update({ where: { id }, data: answered ? { answeredAt: new Date(), answeredBy: user.name } : { answeredAt: null, answeredBy: null } });
  return { ok: true };
});

export const DELETE = route(async (_req, { id }) => {
  await mine(await requireStaff("CUSTOMERS", "HELPERS"), id);
  const e = await db.enquiry.delete({ where: { id } });
  if (e.cvUrl) await removeUpload(e.cvUrl);
  return { ok: true };
});
