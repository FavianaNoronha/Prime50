import "server-only";
import { randomInt } from "node:crypto";
import { z } from "zod";
import type { City, User } from "@prisma/client";
import { HttpError } from "./api";
import { CITY_KEYS, MIN_AGE } from "./catalog";
import { db } from "./db";
import { placeProblem, pointOf } from "./zones";
import { cardNumber, checkEligibility } from "./membership";
import { hashPassword } from "./password";

// Public sign-up only ever creates a paying family account. Companions and staff are added by admin.
export const payerSchema = z.object({
  name: z.string().trim().min(2, "please enter your name").max(80),
  email: z.email(),
  phone: z.string().trim().max(20).optional(),
  password: z.string().min(8, "use at least 8 characters").max(200),
  payerSegment: z.enum(["INTER_STATE", "NRI", "SAME_CITY", "SELF_PAYING"]),
});
const text = (max: number) => z.string().trim().max(max).optional();
export const pinFields = {
  lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional(),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "a pincode has six numbers").optional(),
};
/** Checked before anything is saved, so nobody ends up with half an account. */
export function assertPlace(d: { city: City; lat?: number; lng?: number }, joining = true) {
  const problem = placeProblem(d.city, pointOf({ lat: d.lat ?? null, lng: d.lng ?? null }), joining);
  if (problem) throw new HttpError(["outside", "later"].includes(problem.kind) ? 409 : 400, problem.text);
}
export const memberSchema = z.object({
  fullName: z.string().trim().min(2, "please enter their full name").max(80),
  relation: z.enum(["Mother", "Father", "Self", "Parent"]),
  dob: z.iso.date("please enter a date of birth"),
  city: z.enum(CITY_KEYS),
  address: z.string().trim().min(5, "please enter an address the companion can find").max(300),
  ...pinFields,
  languages: z.string().trim().min(2).max(120),
  phone: text(20), bloodGroup: text(5), chronicConditions: text(300), allergies: text(300), preferredHospital: text(120), insurer: text(80), tpa: text(80), doctorName: text(80), doctorClinic: text(120),
  emergencyContactName: text(80), emergencyContactPhone: text(20),
});

/** The age rule. Throws with a kind explanation when someone cannot be a member yet. */
export function assertEligible(dob: string) {
  const check = checkEligibility(dob);
  if (!check) throw new HttpError(400, "Please check the date of birth.");
  if (!check.eligible) throw new HttpError(400, `Membership opens at ${MIN_AGE}. They will be eligible in ${check.yearsToGo} ${check.yearsToGo === 1 ? "year" : "years"}.`);
  return check.age;
}

export async function createPayer(d: z.infer<typeof payerSchema>) {
  const email = d.email.toLowerCase();
  if (await db.user.findUnique({ where: { email } })) throw new HttpError(409, "There is already an account with that email. Try signing in.");
  const nri = d.payerSegment === "NRI";
  return db.user.create({
    data: {
      name: d.name, email, phone: d.phone || null, passwordHash: hashPassword(d.password),
      payerSegment: d.payerSegment, currency: nri ? "USD" : "INR", country: nri ? "INTL" : "IN",
    },
  });
}

export async function createMember(user: User, { doctorName, doctorClinic, ...d }: z.infer<typeof memberSchema>) {
  const age = assertEligible(d.dob);
  assertPlace(d);
  const pinned = d.lat !== undefined && d.lng !== undefined;
  let memberCardNumber = "";
  do memberCardNumber = cardNumber(d.city, randomInt(10000, 99999));
  while (await db.parentProfile.findUnique({ where: { memberCardNumber } }));
  return db.parentProfile.create({ data: { ...d, ...(doctorName && { doctors: { create: { name: doctorName, clinic: doctorClinic || d.preferredHospital || "Clinic not given" } } }), dob: new Date(d.dob), age, is50PlusVerified: true, memberCardNumber, payerId: user.id, lat: pinned ? d.lat : null, lng: pinned ? d.lng : null, ...(pinned && { pinnedAt: new Date(), pinnedBy: user.name }) } });
}
