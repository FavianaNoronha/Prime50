import { z } from "zod";
import { PaymentMethod, PlanTier, ServiceType } from "@prisma/client";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { amountDue, baseDue } from "@/lib/booking-rules";
import { activePlan, checkBenefitCode } from "@/lib/bookings";
import { discounted, plan, planPrice, service, servicePrice } from "@/lib/catalog";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { canPayOnline, isLive, providerFor, startCheckout } from "@/lib/payments";
import { RENEW_DAYS } from "@/lib/plan-reminders";

// The price always comes from the server. The browser only says what is being bought.
const schema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("quote"), parentId: z.string(), serviceType: z.enum(ServiceType), benefitCode: z.string().trim().max(40).optional() }),
  z.object({ kind: z.literal("booking"), bookingId: z.string(), method: z.enum(PaymentMethod).optional() }),
  z.object({ kind: z.literal("plan"), planTier: z.enum(PlanTier), method: z.enum(PaymentMethod).optional() }),
]);

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const d = await body(req, schema);

  if (d.kind === "quote") {
    const parent = await assertParent(user, d.parentId);
    const payer = await db.user.findUniqueOrThrow({ where: { id: parent.payerId } });
    const sub = await activePlan(payer.id);
    const base = d.serviceType === "EMERGENCY_SUPPORT" && sub ? 0 : servicePrice(d.serviceType, payer.currency);
    const goodwill = Math.min(payer.goodwillCredit, base);
    if (!d.benefitCode) return { amount: base - goodwill, base, goodwill, currency: payer.currency };
    const { acct } = await checkBenefitCode(d.benefitCode, payer);
    const price = discounted(base, acct.discountPercent), off = Math.min(payer.goodwillCredit, price);
    return { amount: price - off, base, goodwill: off, currency: payer.currency, company: acct.companyName, percent: acct.discountPercent };
  }

  let amount: number, currency: string, payerId: string, label: string, bookingId: string | undefined, planTier: PlanTier | undefined;
  if (d.kind === "booking") {
    const b = await db.booking.findUnique({ where: { id: d.bookingId } });
    if (!b) throw new HttpError(404, "Booking not found.");
    await assertParent(user, b.parentId);
    if (!amountDue(b)) throw new HttpError(400, "There is nothing to pay for this visit.");
    ({ currency, payerId } = b);
    amount = amountDue(b);
    bookingId = b.id;
    label = b.status === "CANCELLED" ? "Cancellation charge" : baseDue(b) ? service(b.serviceType).name : "Extra time";
  } else {
    if (user.role !== "PAYER") throw new HttpError(403, "The person who pays needs to choose the plan.");
    const now = await activePlan(user.id);
    if (now?.planTier === d.planTier && now.renewsAt.getTime() - Date.now() > RENEW_DAYS * 86400_000) throw new HttpError(400, `You already have this plan until ${fmtDate(now.renewsAt)}. You can renew it in the last ${RENEW_DAYS} days.`);
    currency = user.currency;
    payerId = user.id;
    planTier = d.planTier;
    amount = planPrice(d.planTier, currency);
    label = plan(d.planTier)!.name;
  }
  if (!canPayOnline(currency)) throw new HttpError(503, "Online payment is not switched on yet. Please contact us, and we will help you pay.");
  const provider = providerFor(currency);
  const payment = await db.payment.create({ data: { payerId, bookingId, planTier, method: provider === "RAZORPAY" ? d.method : undefined, provider, amount, currency, isSandbox: !isLive(provider) } });
  const { start, ref } = await startCheckout(payment, label);
  if (ref) await db.payment.update({ where: { id: payment.id }, data: { providerRef: ref } });
  return { paymentId: payment.id, provider, amount, currency, label, start };
});
