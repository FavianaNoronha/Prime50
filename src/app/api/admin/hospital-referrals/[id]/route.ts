import { randomBytes, randomInt } from "node:crypto";
import { z } from "zod";
import { HttpError, body, route } from "@/lib/api";
import { MIN_AGE, plan } from "@/lib/catalog";
import { db } from "@/lib/db";
import { notifyFamily } from "@/lib/notifications";
import { hashPassword } from "@/lib/password";
import { requireStaff } from "@/lib/staff";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), status: z.enum(["CONTACTED", "DECLINED"]) }),
  z.object({ action: z.literal("activate"), email: z.email(), address: z.string().trim().min(5).max(300), languages: z.string().trim().min(2).max(120) }),
]);

export const PATCH = route(async (req, { id }) => {
  await requireStaff("CUSTOMERS");
  const d = await body(req, schema);
  const r = await db.hospitalReferral.findUnique({ where: { id } });
  if (!r) throw new HttpError(404, "Referral not found.");
  if (r.status === "ACTIVATED") throw new HttpError(400, "This pack is already active.");
  if (d.action === "status") {
    await db.hospitalReferral.update({ where: { id }, data: { status: d.status } });
    return { ok: true };
  }
  if (r.patientAge < MIN_AGE) throw new HttpError(400, `Membership opens at ${MIN_AGE}.`);
  const email = d.email.toLowerCase();
  if (await db.user.findUnique({ where: { email } })) throw new HttpError(409, "That family already has an account. Ask them to add the member from their dashboard.");
  // Turns the referral into a real member: family login, member card and an invoiced recovery pack.
  const password = randomBytes(6).toString("base64url");
  const pack = plan("RECOVERY_30")!;
  const parent = await db.$transaction(async (tx) => {
    const payer = await tx.user.create({ data: { name: r.familyContact, phone: r.familyPhone, email, passwordHash: hashPassword(password), payerSegment: "HOSPITAL_REFERRAL" } });
    const p = await tx.parentProfile.create({
      data: {
        payerId: payer.id, fullName: r.patientName, age: r.patientAge, is50PlusVerified: false, city: r.city, address: d.address, languages: d.languages, chronicConditions: r.diagnosis, preferredHospital: r.hospitalName,
        emergencyContactName: r.familyContact, emergencyContactPhone: r.familyPhone, memberCardNumber: `P50-REC-${randomInt(100000, 999999)}`,
      },
    });
    await tx.subscription.create({
      data: { payerId: payer.id, planTier: "RECOVERY_30", currency: "INR", amount: Math.round((pack.inr * r.packDays) / 30), creditsRemaining: Math.round((pack.credits * r.packDays) / 30), provider: "INVOICE", renewsAt: new Date(Date.now() + r.packDays * 86400_000) },
    });
    await tx.hospitalReferral.update({ where: { id }, data: { status: "ACTIVATED", createdParentId: p.id } });
    return p;
  });
  await notifyFamily(parent, `Welcome. ${r.patientName}'s ${r.packDays}-day recovery pack from ${r.hospitalName} is active. We will call today to plan the first week.`);
  return { message: `Active. Give the family this first password for ${email}: ${password}` };
});
