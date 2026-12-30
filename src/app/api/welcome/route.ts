import { z } from "zod";
import { HttpError, body, rateLimit, route } from "@/lib/api";
import { visitSchema } from "@/lib/ai/guide-server";
import { startSession } from "@/lib/auth";
import { visitTimeProblem } from "@/lib/booking-rules";
import { createBooking } from "@/lib/bookings";
import { fromIst } from "@/lib/format";
import { assertEligible, assertPlace, createMember, createPayer, memberSchema, payerSchema } from "@/lib/join";
import { assertOffered } from "@/lib/switches";

const schema = z.object({
  visit: visitSchema,
  account: payerSchema.extend({ phone: z.string().trim().min(8, "please enter a number we can reach you on").max(20) }),
  member: memberSchema.pick({ fullName: true, relation: true, dob: true, city: true, address: true, languages: true, lat: true, lng: true, pincode: true }),
});

/** A first visit in one go: account, member and booking. Everything is checked before anything is saved. */
export const POST = route(async (req) => {
  const { visit, account, member } = await body(req, schema);
  rateLimit("register", 30, 60_000);
  if ((member.relation === "Self") !== (account.payerSegment === "SELF_PAYING")) throw new HttpError(400, "Please choose who the visit is for.");
  assertEligible(member.dob);
  assertPlace(member);
  const scheduledAt = fromIst(visit.date, visit.time), problem = visitTimeProblem(visit.serviceType, scheduledAt);
  if (problem) throw new HttpError(400, problem);
  await assertOffered(visit.serviceType, member.city);
  const user = await createPayer(account);
  const parent = await createMember(user, { ...member, ...(member.relation === "Self" ? { phone: account.phone } : { emergencyContactName: account.name, emergencyContactPhone: account.phone }) });
  await startSession(user);
  const b = await createBooking(user, { parentId: parent.id, serviceType: visit.serviceType, scheduledAt, hospitalOrLocation: visit.place, specialNotes: visit.notes, payWith: "later", viaAgent: true });
  return { visit: `/dashboard/visits/${b.id}` };
});
