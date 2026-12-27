import "server-only";
import { z } from "zod";
import type { User } from "@prisma/client";
import { assertParent } from "./access";
import { HttpError } from "./api";
import { db } from "./db";
import { sameName } from "./names";

export const MAX_DOCTORS = 10;
const phone = z.string().trim().regex(/^[+\d][\d\s-]{5,18}$/, "please check the number").optional();
export const doctorSchema = z.object({ name: z.string().trim().min(2, "please write the doctor's name").max(80), clinic: z.string().trim().min(3, "please write the clinic or hospital").max(120), speciality: z.string().trim().max(60).optional(), phone });
export const careSchema = z.object({ preferredHospital: z.string().trim().max(120).optional(), insurer: z.string().trim().max(80).optional(), tpa: z.string().trim().max(80).optional() });

export async function addDoctor(user: User, parentId: string, d: z.infer<typeof doctorSchema>) {
  await assertParent(user, parentId);
  const have = await db.memberDoctor.findMany({ where: { parentId } });
  if (have.some((x) => sameName(x.name, d.name) && sameName(x.clinic, d.clinic))) throw new HttpError(409, "That doctor is already saved.");
  if (have.length >= MAX_DOCTORS) throw new HttpError(400, `You can save ${MAX_DOCTORS} doctors. Please remove one first.`);
  return db.memberDoctor.create({ data: { ...d, parentId } });
}
export async function removeDoctor(user: User, id: string) {
  const d = await db.memberDoctor.findUnique({ where: { id } });
  if (!d) throw new HttpError(404, "That doctor was not found.");
  await assertParent(user, d.parentId);
  await db.memberDoctor.delete({ where: { id } });
}
/** The whole form is saved at once, so an emptied field is emptied here too. */
export async function saveCare(user: User, parentId: string, d: z.infer<typeof careSchema>) {
  await assertParent(user, parentId);
  await db.parentProfile.update({ where: { id: parentId }, data: { preferredHospital: d.preferredHospital || null, insurer: d.insurer || null, tpa: d.tpa || null } });
}
/** For a booking without a named doctor: the one saved doctor at that clinic, if there is exactly one. */
export async function doctorAt(parentId: string, place: string) {
  const at = (await db.memberDoctor.findMany({ where: { parentId } })).filter((x) => sameName(x.clinic, place));
  return at.length === 1 ? at[0].name : null;
}
