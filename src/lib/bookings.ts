import "server-only";
import type { BookingStatus, Prisma, ServiceType, User } from "@prisma/client";
import { db } from "./db";
import { HttpError, rateLimit } from "./api";
import { assertParent } from "./access";
import { benefitProblem } from "./benefits";
import { canMove } from "./booking-state";
import { discounted, service, servicePrice } from "./catalog";
import { BACKUP_SLA_HOURS, GOODWILL, EXTRA_MIN, MAX_EXTRA_MIN, NO_SHOW_AFTER_MIN, cancelOutcome, explainCancel, graceApplies, inCurrency, overtimePrice, visitTimeProblem, type CancelInput, type UserReason } from "./booking-rules";
import { dispatchBackup, findClash } from "./dispatch-engine";
import { firstName, fmtDateTime, fmtTime, money } from "./format";
import { offerNext } from "./offers";
import { notifyFamily, notifyOps, notifyOther } from "./notifications";
import { contactOf } from "./phone";
import { doctorAt } from "./doctors";
import { needsRide, rideFor, rideTask, type Ride, type Vehicle } from "./rides";
import { startCode } from "./start-code";
import { assertOffered } from "./switches";
import { visitPay } from "./earnings";
import { readRules } from "./pay";
import type { PayRules } from "./pay-rules";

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

/** One visit of a kind, for one member, at one time. Empty once it is cancelled or moved by us, so the time can be booked again. */
export const slotKey = (parentId: string, type: ServiceType, at: Date) => `${parentId}:${type}:${at.toISOString()}`;

export interface NewBooking {
  parentId: string;
  serviceType: ServiceType;
  scheduledAt: Date;
  hospitalOrLocation: string;
  doctorName?: string;
  ride?: Ride;
  vehicle?: Vehicle;
  specialNotes?: string;
  payWith: "credit" | "checkout" | "later";
  benefitCode?: string;
  viaAgent?: boolean;
}

/** The only place bookings are created, so the wizard and the AI assistant follow the same rules. */
export async function createBooking(user: User, input: NewBooking) {
  const parent = await assertParent(user, input.parentId);
  const payer = await db.user.findUniqueOrThrow({ where: { id: parent.payerId } });
  const problem = visitTimeProblem(input.serviceType, input.scheduledAt);
  if (problem) throw new HttpError(400, problem);
  await assertOffered(input.serviceType, parent.city);

  let price = servicePrice(input.serviceType, payer.currency);
  const sub = await activePlan(payer.id);
  if (input.serviceType === "EMERGENCY_SUPPORT" && sub) price = 0;

  const code = input.benefitCode && price > 0 && input.payWith !== "credit" ? await checkBenefitCode(input.benefitCode, payer) : null;
  if (code) price = discounted(price, code.acct.discountPercent);

  const grace = graceApplies(input.serviceType, !!sub);
  // With visits used up, an urgent visit is still booked and goes on the invoice.
  const useCredit = price > 0 && input.payWith === "credit" && !(grace && sub!.creditsRemaining < 1);
  if (useCredit && !sub) throw new HttpError(400, "There is no active plan to use. Please choose another way to pay.");

  // A member may use the plan. What costs extra is for the person who pays to decide. See visit-requests.ts.
  if (user.role === "PARENT" && price > 0 && !useCredit) throw new HttpError(403, `This costs extra, so ${firstName(payer.name)} needs to say yes first.`);

  const key = slotKey(parent.id, input.serviceType, input.scheduledAt), already = "This visit is already booked. You can see it under Visits.";
  if (await db.booking.findUnique({ where: { slotKey: key } })) throw new HttpError(409, already);
  const doctorName = input.serviceType === "OPD_ESCORT" ? input.doctorName || (await doctorAt(parent.id, input.hospitalOrLocation)) : null;
  const booking = await db.$transaction(async (tx) => {
    if (useCredit) {
      const used = await tx.subscription.updateMany({
        where: { id: sub!.id, creditsRemaining: { gte: 1 } },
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
    // Goodwill from an earlier missed visit comes off the price.
    const wallet = price > 0 && !useCredit ? (await tx.user.findUniqueOrThrow({ where: { id: payer.id } })).goodwillCredit : 0;
    const goodwill = Math.min(wallet, price);
    if (goodwill) {
      const taken = await tx.user.updateMany({ where: { id: payer.id, goodwillCredit: { gte: goodwill } }, data: { goodwillCredit: { decrement: goodwill } } });
      if (!taken.count) throw new HttpError(409, "Your credit just changed. Please try again.");
      price -= goodwill;
    }
    return tx.booking.create({
      data: {
        slotKey: key,
        parentId: parent.id,
        payerId: payer.id,
        serviceType: input.serviceType,
        scheduledAt: input.scheduledAt,
        hospitalOrLocation: input.hospitalOrLocation,
        doctorName,
        ...rideFor(input.serviceType, input.ride, input.vehicle),
        specialNotes: input.specialNotes || null,
        bookedViaAgent: !!input.viaAgent,
        priceAmount: price,
        goodwillUsed: goodwill,
        durationMin: service(input.serviceType).minutes,
        currency: payer.currency,
        benefitCode: code?.acct.benefitCode,
        paymentStatus: price === 0 ? "NOT_REQUIRED" : useCredit ? "PLAN_CREDIT" : input.payWith === "checkout" ? "UNPAID" : grace ? "PAY_LATER_INVOICE" : "PAY_LATER",
        checklistJson: JSON.stringify(service(input.serviceType).checklist.map((label) => ({ label, done: false }))),
      },
    });
  }).catch((e: { code?: string; meta?: { target?: unknown } }) => {
    // Two taps at the same moment: the database lets one through, and nothing is taken for the other.
    if (e.code === "P2002" && String(e.meta?.target).includes("slotKey")) throw new HttpError(409, already);
    throw e;
  });
  await notifyFamily(
    parent,
    `Booked: ${service(input.serviceType).name} for ${parent.fullName} on ${fmtDateTime(booking.scheduledAt)} at ${booking.hospitalOrLocation}${doctorName ? `, with ${doctorName}` : ""}. We will tell you as soon as a helper is assigned.`,
    booking.id,
  );
  await offerNext(booking.id);
  return booking;
}

type Full = Prisma.BookingGetPayload<{ include: { parent: true; companion: { include: { user: true } } } }>;
const load = async (id: string): Promise<Full> => {
  const b = await db.booking.findUnique({ where: { id }, include: { parent: true, companion: { include: { user: true } } } });
  if (!b) throw new HttpError(404, "Booking not found.");
  return b;
};
const cancelInput = (b: Full, r: PayRules): CancelInput => ({
  status: b.status, scheduledAt: b.scheduledAt, hasCompanion: !!b.companionId, price: b.priceAmount, currency: b.currency, paymentStatus: b.paymentStatus, goodwillUsed: b.goodwillUsed, helper: { visit: visitPay(b), travel: b.travelInr ?? r.travelInr, late: r.lateCancelInr, lateHours: r.lateCancelHours },
});

/** Who may use which reason. A companion can only say they cannot come, or that they were turned away. */
async function checkCancel(user: User, b: Full, reason?: UserReason) {
  if (user.role === "COMPANION") {
    if (b.companion?.userId !== user.id) throw new HttpError(403, "That visit is not yours.");
    if (reason !== "COMPANION_NO_SHOW" && reason !== "PARENT_REFUSED_AT_DOOR") throw new HttpError(403, "Only the family or our ops desk can cancel this visit.");
  } else await assertParent(user, b.parentId);
  if (!["PENDING", "ASSIGNED", "EN_ROUTE"].includes(b.status)) throw new HttpError(400, "This visit has already started, so it cannot be cancelled here. Please call us.");
  if (reason === "COMPANION_NO_SHOW") {
    if (!b.companionId) throw new HttpError(400, "No helper was assigned to this visit yet.");
    if (["PAYER", "PARENT"].includes(user.role) && Date.now() < b.scheduledAt.getTime() + NO_SHOW_AFTER_MIN * 60_000) throw new HttpError(400, `You can report this from ${NO_SHOW_AFTER_MIN} minutes after the visit time. Please call the helper first.`);
  }
  if (reason === "PARENT_REFUSED_AT_DOOR" && !b.refusedAt) throw new HttpError(400, "The helper has not recorded reaching the door.");
}

/** What cancelling would cost right now, for the screen that asks "are you sure?". */
export async function quoteCancel(user: User, id: string, reason?: UserReason) {
  const b = await load(id);
  await checkCancel(user, b, reason);
  const input = cancelInput(b, await readRules()), o = cancelOutcome(input, reason);
  return { reason: o.reason, fee: o.fee, refund: o.refund, creditBack: o.creditBack, currency: b.currency, lines: explainCancel(o, input) };
}

const returnCredits = async (tx: Prisma.TransactionClient, payerId: string, n: number) => {
  if (!n) return;
  const sub = await tx.subscription.findFirst({ where: { payerId, status: "ACTIVE" }, orderBy: { createdAt: "desc" } });
  if (sub) await tx.subscription.update({ where: { id: sub.id }, data: { creditsRemaining: { increment: n } } });
};

export async function cancelBooking(user: User, id: string, { reason, expectFee, note }: { reason?: UserReason; expectFee?: number; note?: string } = {}) {
  const b = await load(id);
  await checkCancel(user, b, reason);
  if (reason === "COMPANION_NO_SHOW") return reportNoShow(user, b, note);
  const o = cancelOutcome(cancelInput(b, await readRules()), reason);
  // The clock moves while people decide. Nobody is charged more than the figure they agreed to.
  if (expectFee !== undefined && o.fee > expectFee) throw new HttpError(409, "The time left has changed, and so has the charge. Please look at it again.");
  await db.$transaction(async (tx) => {
    const done = await tx.booking.updateMany({
      where: { id: b.id, status: b.status, companionId: b.companionId, paymentStatus: b.paymentStatus },
      data: { slotKey: null, status: "CANCELLED", cancellationReason: o.reason, cancelledAt: new Date(), cancelledBy: user.name, feeAmount: o.fee, refundAmount: { increment: o.refund }, paymentStatus: o.paymentStatus, ...NO_LOCATION },
    });
    if (!done.count) throw new HttpError(409, "This visit just changed. Please refresh.");
    await tx.jobOffer.updateMany({ where: { bookingId: b.id, status: "OPEN" }, data: { status: "WITHDRAWN", answeredAt: new Date() } });
    await returnCredits(tx, b.payerId, o.creditBack);
    if (o.goodwillBack) await tx.user.update({ where: { id: b.payerId }, data: { goodwillCredit: { increment: o.goodwillBack } } });
    await tx.bookingEvent.create({ data: { bookingId: b.id, companionId: b.companionId, kind: "CANCELLED", byName: user.name, note: note || null, payoutInr: o.payoutInr + o.travelInr } });
  });
  const cost = o.fee ? ` Charge: ${money(o.fee, b.currency)}.` : "", back = o.refund ? ` Refund: ${money(o.refund, b.currency)}.` : o.creditBack ? ` ${o.creditBack === 1 ? "Your plan visit is" : "Half a plan visit is"} back on your plan.` : "";
  await notifyFamily(b.parent, `Cancelled: the visit on ${fmtDateTime(b.scheduledAt)}.${cost}${back}${o.reason === "MEDICAL_EMERGENCY_WAIVER" ? ` Nothing is charged. We hope ${firstName(b.parent.fullName)} is better soon.` : ""}`, b.id);
  if (b.companion) await notifyOther(contactOf(b.companion.user), `Cancelled: ${b.parent.fullName}, ${fmtDateTime(b.scheduledAt)}. That time is free again.${o.payoutInr + o.travelInr ? ` You will be paid ${money(o.payoutInr + o.travelInr, "INR")} for it.` : ""}`, { bookingId: b.id });
  if (o.reason === "MEDICAL_EMERGENCY_WAIVER") await notifyOps(`Medical waiver used by ${user.name} for ${b.parent.fullName}, ${fmtDateTime(b.scheduledAt)}.${note ? ` ${note}` : ""} Please check on them.`, { parentId: b.parentId, bookingId: b.id });
  return { ...o, reassigned: null };
}

/** The visit lives on: the family pays nothing for it, and the next suitable companion is sent. */
async function reportNoShow(user: User, b: Full, note?: string) {
  const o = cancelOutcome(cancelInput(b, await readRules()), "COMPANION_NO_SHOW");
  const gift = inCurrency(GOODWILL, b.currency), who = b.companion!;
  // If the time has already passed, the new companion needs an hour to get there.
  const soonest = new Date(Math.ceil((Date.now() + 60 * 60_000) / 300_000) * 300_000);
  const at = b.scheduledAt > soonest ? b.scheduledAt : soonest;
  await db.$transaction(async (tx) => {
    const done = await tx.booking.updateMany({
      where: { id: b.id, status: b.status, companionId: b.companionId, paymentStatus: b.paymentStatus },
      data: { slotKey: null, status: "PENDING", companionId: null, payInr: null, travelInr: null, payLevel: null, assignedAt: null, enRouteAt: null, arrivedAt: null, refusedAt: null, etaAt: null, startProof: null, helperNote: null, scheduledAt: at, backupDueAt: new Date(Date.now() + BACKUP_SLA_HOURS * 3600_000), refundAmount: { increment: o.refund }, paymentStatus: o.paymentStatus, goodwillUsed: 0, ...NO_LOCATION },
    });
    if (!done.count) throw new HttpError(409, "This visit just changed. Please refresh.");
    await returnCredits(tx, b.payerId, o.creditBack);
    await tx.user.update({ where: { id: b.payerId }, data: { goodwillCredit: { increment: gift + o.goodwillBack } } });
    await tx.companionProfile.update({ where: { id: who.id }, data: { penaltyFlags: { increment: 1 } } });
    await tx.bookingEvent.create({ data: { bookingId: b.id, companionId: who.id, kind: "NO_SHOW", byName: user.name, note: note || null } });
  });
  const free = o.refund ? ` You will get ${money(o.refund, b.currency)} back in full` : o.creditBack ? " Your plan visit is back on your plan" : " You will not be charged for this visit";
  await notifyFamily(b.parent, `We are sorry. ${who.user.name} cannot be with ${firstName(b.parent.fullName)}. We are sending someone else.${free}, and we have added ${money(gift, b.currency)} for next time.`, b.id);
  await notifyOther(contactOf(who.user), `The visit with ${b.parent.fullName} has moved to someone else, and a missed visit is noted on your profile. If that is wrong, please call our ops desk.`, { bookingId: b.id });
  await notifyOps(`P1: ${who.user.name} did not come for ${b.parent.fullName}. Finding a replacement.`, { parentId: b.parentId, bookingId: b.id });
  const backup = await dispatchBackup(b.id);
  return { ...o, goodwill: gift, scheduledAt: at, reassigned: backup && { companionId: backup.id, name: backup.user.name } };
}

/** Wiped whenever a visit ends, so nobody's position outlives it. */
const NO_LOCATION = { liveLat: null, liveLng: null, liveAccuracy: null, liveAt: null };

/** The companion asks for another half hour. On Peace of Mind Complete it is given at once, otherwise the family is asked. */
export async function requestOvertime(user: User, id: string) {
  const b = await load(id);
  if (b.companion?.userId !== user.id) throw new HttpError(403, "That visit is not yours.");
  if (b.status !== "IN_PROGRESS") throw new HttpError(400, "You can ask for more time once the visit has started.");
  if (b.overtimeStatus === "REQUESTED") throw new HttpError(400, "The family has already been asked. Please wait for their answer.");
  if (b.overtimeMin + b.overtimeHours * 60 >= MAX_EXTRA_MIN) throw new HttpError(400, "Please call our ops desk to go on longer.");
  const price = await extraPrice(b);
  await db.booking.update({ where: { id: b.id }, data: { overtimeStatus: "REQUESTED" } });
  if (price === 0) return approveOvertime(b, user.name, 0);
  await notifyFamily(b.parent, `The doctor is running late. ${user.name} asks to stay half an hour more with ${firstName(b.parent.fullName)} for ${money(price, b.currency)}. Open the visit to say yes.`, b.id);
  return { status: "REQUESTED", price };
}

export async function answerOvertime(user: User, id: string, approve: boolean) {
  const b = await load(id);
  await assertParent(user, b.parentId);
  if (b.overtimeStatus !== "REQUESTED" || b.status !== "IN_PROGRESS") throw new HttpError(400, "Nobody is asking for more time on this visit.");
  if (approve) return approveOvertime(b, user.name, await extraPrice(b));
  await db.booking.update({ where: { id: b.id }, data: { overtimeStatus: "DECLINED" } });
  if (b.companion) await notifyOther(contactOf(b.companion.user), `The family cannot add time. Please see ${firstName(b.parent.fullName)} home, or call our ops desk if that is not possible.`, { bookingId: b.id });
  await notifyOps(`Extra time declined for ${b.parent.fullName}. Please check they can get home.`, { parentId: b.parentId, bookingId: b.id });
  return { status: "DECLINED", price: 0 };
}

const extraPrice = async (b: Full) => overtimePrice(b.currency, (await readRules()).familyHalfHourInr, (await activePlan(b.payerId))?.planTier);

async function approveOvertime(b: Full, by: string, price: number) {
  const { halfHourInr } = await readRules();
  const clash = await db.$transaction(async (tx) => {
    const done = await tx.booking.updateMany({ where: { id: b.id, status: "IN_PROGRESS", overtimeStatus: "REQUESTED" }, data: { overtimeStatus: "APPROVED", overtimeMin: { increment: EXTRA_MIN }, durationMin: { increment: EXTRA_MIN }, addOnAmount: { increment: price } } });
    if (!done.count) throw new HttpError(409, "This was already answered.");
    await tx.bookingEvent.create({ data: { bookingId: b.id, companionId: b.companionId, kind: "OVERTIME", byName: by, note: price ? `Half an hour, ${money(price, b.currency)}` : "Half an hour, included in the plan", payoutInr: halfHourInr } });
    return b.companionId ? findClash(tx, b.companionId, { scheduledAt: b.scheduledAt, durationMin: b.durationMin + EXTRA_MIN }, { bookingId: b.id }) : null;
  });
  if (clash) await notifyOps(`${b.companion!.user.name} is staying longer with ${b.parent.fullName}, which runs into their ${clash.what} at ${fmtDateTime(clash.scheduledAt)}. Please move one of them.`, { parentId: b.parentId, bookingId: b.id });
  await notifyFamily(b.parent, `Half an hour is added to ${firstName(b.parent.fullName)}'s visit${price ? ` for ${money(price, b.currency)}` : ", included in your plan"}.`, b.id);
  if (b.companion && price) await notifyOther(contactOf(b.companion.user), `The family said yes to half an hour more with ${firstName(b.parent.fullName)}.`, { bookingId: b.id });
  return { status: "APPROVED", price };
}

/** "I am at the door", between setting off and starting. */
export async function markArrived(user: User, id: string) {
  const b = await load(id);
  if (b.companion?.userId !== user.id) throw new HttpError(403, "That visit is not yours.");
  const done = await db.booking.updateMany({ where: { id, status: "EN_ROUTE", arrivedAt: null }, data: { arrivedAt: new Date() } });
  if (!done.count) throw new HttpError(400, b.arrivedAt ? "You have already said that you arrived." : "Please tap “I am on my way” first.");
  await notifyFamily(b.parent, `${b.companion.user.name} has arrived for ${firstName(b.parent.fullName)}'s visit.`, b.id);
}

export async function moveBooking(user: User, bookingId: string, to: BookingStatus, gps?: { lat: number; lng: number }, more: { etaMin?: number; code?: string } = {}) {
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: { parent: true, companion: { include: { user: true } } } });
  if (!b) throw new HttpError(404, "Booking not found.");

  if (to === "CANCELLED") {
    await cancelBooking(user, bookingId);
    return;
  }

  const isTheirs = b.companion?.userId === user.id;
  if (!isTheirs) {
    if (user.role !== "ADMIN") throw new HttpError(403, "That visit is not yours.");
    await assertParent(user, b.parentId); // staff need access to customers
  }
  if (to === "IN_PROGRESS" && b.refusedAt) throw new HttpError(400, "You recorded that they did not want to go. If that has changed, tap “They will go after all” first.");
  if (!["EN_ROUTE", "IN_PROGRESS", "COMPLETED"].includes(to) || !canMove(b.status, to)) throw new HttpError(400, "That step is not next for this visit.");
  // A wrong code never starts a visit. No code at all does, because not every member can read one out, but the family and our desk are told.
  if (to === "IN_PROGRESS" && more.code !== undefined) rateLimit(`start-code:${b.id}`, 6, 10 * 60_000);
  if (to === "IN_PROGRESS" && more.code !== undefined && more.code !== startCode(b)) throw new HttpError(400, "That is not the start code for this visit. Please check it with the member or the family.");
  const now = new Date(), etaAt = more.etaMin ? new Date(now.getTime() + more.etaMin * 60_000) : null;
  await db.booking.update({
    where: { id: b.id },
    data: {
      status: to,
      ...(to === "EN_ROUTE" && { enRouteAt: now, ...(etaAt && { etaAt }) }),
      // Sharing on the way ends at the door unless the member has agreed to be on the map.
      ...(to === "IN_PROGRESS" && { checkInAt: now, startProof: more.code ? "CODE" : "NO_CODE", checkInLat: gps?.lat, checkInLng: gps?.lng, ...(!b.parent.liveLocationAt && NO_LOCATION) }),
      ...(to === "COMPLETED" && { checkOutAt: now, overtimeStatus: null, ...NO_LOCATION }),
    },
  });
  if (to === "COMPLETED" && b.companionId)
    await db.companionProfile.update({ where: { id: b.companionId }, data: { completedVisits: { increment: 1 } } });
  const who = b.companion?.user.name ?? "Your helper";
  const parent = firstName(b.parent.fullName);
  await notifyFamily(
    b.parent,
    to === "EN_ROUTE" ? `${who} is on the way to ${parent}${etaAt ? `, and expects to arrive by ${fmtTime(etaAt)}` : ""}. Start code: ${startCode(b)}. Give it only to ${firstName(who)}, at the door.`
      : to === "IN_PROGRESS" ? `${who} has checked in with ${parent} at ${b.hospitalOrLocation}${gps ? " (location recorded)" : ""}.${more.code ? "" : " The start code was not used. If that surprises you, please call."}`
      : `${parent} is back home safely. The visit report is being written.`,
    b.id,
  );
}

/** The helper says when they will be there. The family is told when it is new, or has moved by ten minutes or more. */
export async function setArrival(user: User, id: string, minutes: number) {
  const b = await load(id);
  if (b.companion?.userId !== user.id) throw new HttpError(403, "That visit is not yours.");
  if (!["ASSIGNED", "EN_ROUTE"].includes(b.status) || b.arrivedAt) throw new HttpError(400, "You can change this until you arrive.");
  const etaAt = new Date(Date.now() + minutes * 60_000);
  await db.booking.update({ where: { id }, data: { etaAt } });
  if (!b.etaAt || Math.abs(b.etaAt.getTime() - etaAt.getTime()) >= 600_000) await notifyFamily(b.parent, `${b.companion.user.name} expects to be with ${firstName(b.parent.fullName)} by ${fmtTime(etaAt)}.`, b.id);
  return { etaAt };
}

/** The family changes who books the ride. The companion hears about it, because it changes what they must do. */
export async function changeRide(user: User, id: string, d: { ride: Ride; vehicle?: Vehicle }) {
  const b = await db.booking.findUnique({ where: { id }, include: { companion: { include: { user: true } } } });
  if (!b) throw new HttpError(404, "Booking not found.");
  const parent = await assertParent(user, b.parentId);
  if (!needsRide(b.serviceType)) throw new HttpError(400, "This visit has no ride.");
  if (!["PENDING", "ASSIGNED", "EN_ROUTE", "IN_PROGRESS"].includes(b.status)) throw new HttpError(400, "This visit is over.");
  const next = rideFor(b.serviceType, d.ride, d.vehicle);
  if (next.ride === b.ride && next.vehicle === b.vehicle) return;
  await db.booking.update({ where: { id }, data: next });
  if (b.companion) await notifyOther(contactOf(b.companion.user), `The ride for ${firstName(parent.fullName)} has changed. ${rideTask(next, firstName(parent.fullName))}`, { bookingId: id });
}
