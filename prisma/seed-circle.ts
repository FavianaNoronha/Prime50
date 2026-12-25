// Sample data for the family circle, care manager, spending and medicine alerts. Kept apart so it can also be added to an older demo database.
import type { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { fromIst, istDate } from "../src/lib/format";

const day = (offset: number, time = "10:00") => fromIst(istDate(new Date(Date.now() + offset * 86400_000)), time);

export async function seedCircle(db: PrismaClient) {
  const meera = await db.parentProfile.findFirst({ where: { memberCardNumber: "P50-MNG-1042" } });
  if (!meera || (await db.user.findUnique({ where: { email: "neha@demo.prime50.in" } }))) return false;
  const passwordHash = hashPassword("demo1234");
  const neha = await db.user.create({ data: { email: "neha@demo.prime50.in", name: "Neha Pai", passwordHash, payerSegment: "INTER_STATE", phone: "+91 00000 10423" } });
  const nandini = await db.user.create({ data: { email: "nandini@demo.prime50.in", name: "Nandini Shenoy", passwordHash, role: "ADMIN", phone: "+91 00000 00002" } });
  await db.parentProfile.update({ where: { id: meera.id }, data: { careManagerId: nandini.id, medAlertsAt: day(-20) } });
  await db.familyLink.create({ data: { parentId: meera.id, userId: neha.id, name: "Neha Pai", relation: "Daughter", invitedBy: "Rohan Pai", joinedAt: day(-15), seeVisits: true, seeHealth: true, getAlerts: true, createdAt: day(-16) } });
  await db.familyTask.createMany({ data: [
    { parentId: meera.id, title: "Renew the Star Health policy", dueOn: istDate(day(20)), who: "Rohan", addedBy: "Rohan Pai", createdAt: day(-3) },
    { parentId: meera.id, title: "Take Amma's old spectacles to be repaired", dueOn: istDate(day(3)), who: "Neha", addedBy: "Neha Pai", createdAt: day(-2) },
    { parentId: meera.id, title: "Buy new batteries for the BP machine", addedBy: "Rohan Pai", doneAt: day(-1), doneBy: "Neha Pai", createdAt: day(-5) },
  ] });
  await db.careMessage.createMany({ data: [
    { parentId: meera.id, fromName: "Nandini Shenoy", fromTeam: true, text: "Namaste Rohan. I look after Meera ji at Prime50. Write to me here about visits, papers or anything that worries you.", createdAt: day(-14, "11:00"), readAt: day(-14, "12:10") },
    { parentId: meera.id, fromName: "Rohan Pai", text: "Thank you. Could the next visit be in the morning? Amma gets tired after lunch.", createdAt: day(-13, "18:20"), readAt: day(-13, "18:40") },
    { parentId: meera.id, fromName: "Nandini Shenoy", fromTeam: true, text: "Yes, I have asked for 10 AM with Sharmila.", createdAt: day(-13, "18:45"), readAt: day(-13, "19:00") },
  ] });
  const past = await db.booking.findFirst({ where: { parentId: meera.id, status: "REPORT_SENT" }, include: { companion: { include: { user: true } } }, orderBy: { scheduledAt: "asc" } });
  if (past) await db.visitExpense.createMany({ data: [
    { bookingId: past.id, parentId: meera.id, what: "Telmisartan 80 mg, one strip", amountInr: 148, addedBy: past.companion!.user.name, createdAt: past.scheduledAt, paidBackAt: day(-20), paidBackBy: "Rohan Pai" },
    { bookingId: past.id, parentId: meera.id, what: "Auto rickshaw home", amountInr: 120, addedBy: past.companion!.user.name, createdAt: past.scheduledAt },
  ] });
  return true;
}
