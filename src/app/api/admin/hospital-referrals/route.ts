import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { CITY_KEYS } from "@/lib/catalog";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff";

const schema = z.object({
  hospitalName: z.string().trim().min(2).max(120), city: z.enum(CITY_KEYS), patientName: z.string().trim().min(2).max(80), patientAge: z.number().int().min(1).max(115),
  familyContact: z.string().trim().min(2).max(80), familyPhone: z.string().trim().min(6).max(20), dischargeDate: z.iso.date(),
  diagnosis: z.string().trim().min(2).max(300), careNeeded: z.string().trim().min(2).max(500), packDays: z.union([z.literal(15), z.literal(30)]),
});

export const GET = route(async () => {
  await requireStaff("CUSTOMERS");
  return { referrals: await db.hospitalReferral.findMany({ orderBy: { createdAt: "desc" } }) };
});

export const POST = route(async (req) => {
  await requireUser("ADMIN", "HOSPITAL_DESK");
  const { dischargeDate, ...d } = await body(req, schema);
  await db.hospitalReferral.create({ data: { ...d, dischargeDate: new Date(`${dischargeDate}T10:00:00+05:30`) } });
  return { ok: true };
});
