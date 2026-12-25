import { randomInt } from "node:crypto";
import { z } from "zod";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { parentsFor } from "@/lib/access";
import { CITY_KEYS, MIN_AGE } from "@/lib/catalog";
import { db } from "@/lib/db";
import { ageOn } from "@/lib/format";

const text = (max: number) => z.string().trim().max(max).optional();
const schema = z.object({
  fullName: z.string().trim().min(2, "please enter their full name").max(80),
  relation: z.enum(["Mother", "Father", "Self", "Parent"]),
  dob: z.iso.date("please enter a date of birth"),
  city: z.enum(CITY_KEYS),
  address: z.string().trim().min(5, "please enter an address the companion can find").max(300),
  languages: z.string().trim().min(2).max(120),
  phone: text(20), bloodGroup: text(5), chronicConditions: text(300), allergies: text(300), preferredHospital: text(120),
  emergencyContactName: text(80), emergencyContactPhone: text(20),
});

const PREFIX: Record<string, string> = { GOA: "GOA", MANGALORE: "MNG", UDUPI: "UDP", HYDERABAD: "HYD" };

export const GET = route(async () => ({ parents: await parentsFor(await requireUser("PAYER", "PARENT", "ADMIN")) }));

export const POST = route(async (req) => {
  const user = await requireUser("PAYER");
  const d = await body(req, schema);
  const dob = new Date(d.dob);
  const age = ageOn(dob);
  if (age < MIN_AGE) throw new HttpError(400, `Membership opens at ${MIN_AGE}. They will be eligible in ${MIN_AGE - age} ${MIN_AGE - age === 1 ? "year" : "years"}.`);
  if (age > 115) throw new HttpError(400, "Please check the date of birth.");
  const prefix = PREFIX[d.city.split("_")[0]];
  let memberCardNumber = "";
  do memberCardNumber = `P50-${prefix}-${randomInt(10000, 99999)}`;
  while (await db.parentProfile.findUnique({ where: { memberCardNumber } }));
  const parent = await db.parentProfile.create({ data: { ...d, dob, age, is50PlusVerified: true, memberCardNumber, payerId: user.id } });
  return { parent };
});
