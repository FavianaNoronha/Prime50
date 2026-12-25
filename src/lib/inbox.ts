import "server-only";
import { z } from "zod";
import { db } from "./db";
import { notifyOps } from "./notifications";
import { REGIONS_SERVED, ROLES, TOPICS } from "./site";
import { saveUpload } from "./storage";

const person = {
  name: z.string().trim().min(2, "please enter your name").max(80), email: z.email("please check your email address").max(160),
  phone: z.string().trim().max(20).optional(),
  website: z.string().max(200).optional(), // hidden from people, so only robots fill it in
};
export const enquirySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("CONTACT"), ...person, topic: z.enum(TOPICS), message: z.string().trim().min(5, "please write a few words").max(2000) }),
  z.object({
    kind: z.literal("CAREER"), ...person, topic: z.enum(ROLES.map((r) => r.id) as [string, ...string[]]), city: z.enum(REGIONS_SERVED),
    languages: z.string().trim().min(2, "please list your languages").max(120), message: z.string().trim().min(5, "please write a few words").max(2000),
  }),
]);

export async function saveEnquiry({ website, ...d }: z.infer<typeof enquirySchema>, cv: File | null) {
  if (website) return;
  const cvUrl = d.kind === "CAREER" && cv ? await saveUpload(cv) : undefined;
  await db.enquiry.create({ data: { ...d, email: d.email.toLowerCase(), cvUrl } });
  // The details stay in the app, behind a sign-in.
  await notifyOps(d.kind === "CAREER" ? `New job application: ${d.topic}. See Messages.` : `New message from the Contact page: ${d.topic}. See Messages.`);
}
