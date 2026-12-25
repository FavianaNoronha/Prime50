import "server-only";
import type { BookingStatus, ServiceType, User } from "@prisma/client";
import { db } from "./db";
import { HttpError } from "./api";
import { assertParent } from "./access";
import { benefitProblem } from "./benefits";
import { canMove } from "./booking-state";
import { discounted, service, servicePrice } from "./catalog";
import { firstName, fmtDateTime } from "./format";
import { notifyFamily, notifyOther } from "./notifications";

export const activePlan = (payerId: string) =>
  db.subscription.findFirst({ where: { payerId, status: "ACTIVE", renewsAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });

/** Looks up an employer code and works out whether this payer can use it. */
export async function checkBenefitCode(code: string, payer: User) {
  const acct = await db.corporateAccount.findUnique({ where: { benefitCode: code.trim().toUpperCase() } });
  if (!acct) throw new HttpError(400, "That benefit code is not valid.");
  const alreadyMember = payer.corporateAccountId === acct.id;
  const problem = benefitProblem(acct, alreadyMember);
  if (problem) throw new HttpError(400, problem);
  return { acct, alreadyMember };
}

export interface NewBooking {
  parentId: string;
  serviceType: ServiceType;
  scheduledAt: Date;
  hospitalOrLocation: string;
  specialNotes?: string;
  payWith: "credit" | "checkout" | "later";
  benefitCode?: string;
  viaAgent?: boolean;
}

/** The only place bookings are created, so the wizard and the AI assistant follow the same rules. */
export async function createBooking(user: User, input: NewBooking) {
  const parent = await assertParent(user, input.parentId);
  const payer = await db.user.findUniqueOrThrow({ where: { id: parent.payerId } });
  if (input.scheduledAt.getTime() < Date.now() + 30 * 60_000 && input.serviceType !== "EMERGENCY_SUPPORT")
    throw new HttpError(400, "Please choose a time at least 30 minutes from now.");
  if (input.scheduledAt.getTime() > Date.now() + 180 * 86400_000)
    throw new HttpError(400, "Please choose a date within the next six months.");

  let price = servicePrice(input.serviceType, payer.currency);
  const sub = await activePlan(payer.id);
  if (input.serviceType === "EMERGENCY_SUPPORT" && sub) price = 0;

  const code = input.benefitCode && price > 0 && input.payWith !== "credit" ? await checkBenefitCode(input.benefitCode, payer) : null;
  if (code) price = discounted(price, code.acct.discountPercent);

  const useCredit = price > 0 && input.payWith === "credit";
  if (useCredit && !sub) throw new HttpError(400, "There is no active plan to use. Please choose another way to pay.");

  const booking = await db.$transaction(async (tx) => {
    if (useCredit) {
      const used = await tx.subscription.updateMany({
        where: { id: sub!.id, creditsRemaining: { gt: 0 } },
        data: { creditsRemaining: { decrement: 1 } },
      });
      if (!used.count) throw new HttpError(400, "This month's plan visits are used up. Please choose another way to pay.");
    }
    if (code && !code.alreadyMember) {
      const seat = await tx.corporateAccount.updateMany({
        where: { id: code.acct.id, seatsUsed: { lt: code.acct.seatsTotal } },
        data: { seatsUsed: { increment: 1 } },
      });
      if (!seat.count) throw new HttpError(400, `All ${code.acct.companyName} seats are in use.`);
      await tx.user.update({ where: { id: payer.id }, data: { corporateAccountId: code.acct.id } });
    }
    return tx.booking.create({
      data: {
        parentId: parent.id,
        payerId: payer.id,
        serviceType: input.serviceType,
        scheduledAt: input.scheduledAt,
        hospitalOrLocation: input.hospitalOrLocation,
        specialNotes: input.specialNotes || null,
        bookedViaAgent: !!input.viaAgent,
        priceAmount: price,
        currency: payer.currency,
        benefitCode: code?.acct.benefitCode,
        paymentStatus: price === 0 ? "NOT_REQUIRED" : useCredit ? "PLAN_CREDIT" : input.payWith === "later" ? "PAY_LATER" : "UNPAID",
        checklistJson: JSON.stringify(service(input.serviceType).checklist.map((label) => ({ label, done: false }))),
      },
    });
  });
  await notifyFamily(
    parent,
    `Booked: ${service(input.serviceType).name} for ${parent.fullName} on ${fmtDateTime(booking.scheduledAt)} at ${booking.hospitalOrLocation}. We will tell you as soon as a companion is assigned.`,
    booking.id,
  );
  return booking;
}

export async function assignCompanion(bookingId: string, companionId: string) {
  const [b, c] = await Promise.all([
    db.booking.findUnique({ where: { id: bookingId }, include: { parent: true } }),
    db.companionProfile.findUnique({ where: { id: companionId }, include: { user: true } }),
  ]);
  if (!b) throw new HttpError(404, "Booking not found.");
  if (!c || !c.isActive || !c.aadhaarVerified || !c.policeVerified) throw new HttpError(400, "Only active, fully verified companions can be assigned.");
  if (b.status !== "PENDING" && b.status !== "ASSIGNED") throw new HttpError(400, "This visit has already started.");
  const blocked = await db.companionPreference.findUnique({ where: { parentId_companionId: { parentId: b.parentId, companionId } } });
  if (blocked?.preference === "DO_NOT_MATCH") throw new HttpError(400, `This family has asked for someone other than ${c.user.name}.`);
  const clash = await db.booking.findFirst({
    where: {
      companionId, id: { not: b.id }, status: { in: ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS"] },
      scheduledAt: { gt: new Date(b.scheduledAt.getTime() - 3 * 3600_000), lt: new Date(b.scheduledAt.getTime() + 3 * 3600_000) },
    },
  });
  if (clash) throw new HttpError(400, `${c.user.name} already has a visit within 3 hours of this one.`);
  const updated = await db.booking.update({ where: { id: b.id }, data: { companionId, status: "ASSIGNED", assignedAt: new Date() } });
  await notifyFamily(b.parent, `${c.user.name} (${c.qualification}) will be with ${firstName(b.parent.fullName)} on ${fmtDateTime(b.scheduledAt)}. Aadhaar and police checks are done.`, b.id);
  await notifyOther(c.user.phone ?? c.user.email, `New visit: ${b.parent.fullName}, ${fmtDateTime(b.scheduledAt)}, ${b.hospitalOrLocation}.`, { bookingId: b.id });
  return updated;
}

export async function moveBooking(user: User, bookingId: string, to: BookingStatus, gps?: { lat: number; lng: number }) {
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: { parent: true, companion: { include: { user: true } } } });
  if (!b) throw new HttpError(404, "Booking not found.");

  if (to === "CANCELLED") {
    if (user.role !== "ADMIN") await assertParent(user, b.parentId);
    if (b.status !== "PENDING" && b.status !== "ASSIGNED") throw new HttpError(400, "This visit has already started, so it cannot be cancelled here. Please call us.");
    await db.$transaction(async (tx) => {
      const done = await tx.booking.updateMany({
        where: { id: b.id, status: b.status },
        data: { status: "CANCELLED", paymentStatus: b.paymentStatus === "PAID" ? "REFUND_DUE" : b.paymentStatus === "PLAN_CREDIT" ? "NOT_REQUIRED" : b.paymentStatus },
      });
      if (!done.count) throw new HttpError(409, "This visit just changed. Please refresh.");
      if (b.paymentStatus === "PLAN_CREDIT") {
        const sub = await tx.subscription.findFirst({ where: { payerId: b.payerId, status: "ACTIVE" }, orderBy: { createdAt: "desc" } });
        if (sub) await tx.subscription.update({ where: { id: sub.id }, data: { creditsRemaining: { increment: 1 } } });
      }
    });
    await notifyFamily(b.parent, `Cancelled: the visit on ${fmtDateTime(b.scheduledAt)}.`, b.id);
    return;
  }

  const isTheirs = b.companion?.userId === user.id;
  if (!isTheirs && user.role !== "ADMIN") throw new HttpError(403, "That visit is not yours.");
  if (!["EN_ROUTE", "IN_PROGRESS", "COMPLETED"].includes(to) || !canMove(b.status, to)) throw new HttpError(400, "That step is not next for this visit.");
  const now = new Date();
  await db.booking.update({
    where: { id: b.id },
    data: {
      status: to,
      ...(to === "EN_ROUTE" && { enRouteAt: now }),
      ...(to === "IN_PROGRESS" && { checkInAt: now, checkInLat: gps?.lat, checkInLng: gps?.lng }),
      ...(to === "COMPLETED" && { checkOutAt: now }),
    },
  });
  if (to === "COMPLETED" && b.companionId)
    await db.companionProfile.update({ where: { id: b.companionId }, data: { completedVisits: { increment: 1 } } });
  const who = b.companion?.user.name ?? "Your companion";
  const parent = firstName(b.parent.fullName);
  await notifyFamily(
    b.parent,
    to === "EN_ROUTE" ? `${who} is on the way to ${parent}.`
      : to === "IN_PROGRESS" ? `${who} has checked in with ${parent} at ${b.hospitalOrLocation}${gps ? " (location recorded)" : ""}.`
      : `${parent} is back home safely. The visit report is being written.`,
    b.id,
  );
}
