import { z } from "zod";
import { PlanTier, ServiceType } from "@prisma/client";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { activePlan, checkBenefitCode } from "@/lib/bookings";
import { discounted, plan, planPrice, service, servicePrice } from "@/lib/catalog";
import { db } from "@/lib/db";
import { isLive, providerFor, startCheckout } from "@/lib/payments";

// The price always comes from the server. The browser only says what is being bought.
const schema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("quote"), parentId: z.string(), serviceType: z.enum(ServiceType), benefitCode: z.string().trim().max(40).optional() }),
  z.object({ kind: z.literal("booking"), bookingId: z.string() }),
  z.object({ kind: z.literal("plan"), planTier: z.enum(PlanTier) }),
]);

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const d = await body(req, schema);

  if (d.kind === "quote") {
    const parent = await assertParent(user, d.parentId);
    const payer = await db.user.findUniqueOrThrow({ where: { id: parent.payerId } });
    const sub = await activePlan(payer.id);
    const base = d.serviceType === "EMERGENCY_SUPPORT" && sub ? 0 : servicePrice(d.serviceType, payer.currency);
    if (!d.benefitCode) return { amount: base, base, currency: payer.currency };
    const { acct } = await checkBenefitCode(d.benefitCode, payer);
    return { amount: discounted(base, acct.discountPercent), base, currency: payer.currency, company: acct.companyName, percent: acct.discountPercent };
  }

  let amount: number, currency: string, payerId: string, label: string, bookingId: string | undefined, planTier: PlanTier | undefined;
  if (d.kind === "booking") {
    const b = await db.booking.findUnique({ where: { id: d.bookingId } });
    if (!b) throw new HttpError(404, "Booking not found.");
    await assertParent(user, b.parentId);
    if (b.status === "CANCELLED" || !["UNPAID", "PAY_LATER"].includes(b.paymentStatus)) throw new HttpError(400, "There is nothing to pay for this visit.");
    ({ currency, payerId } = b);
    amount = b.priceAmount;
    bookingId = b.id;
    label = service(b.serviceType).name;
  } else {
    if (user.role !== "PAYER") throw new HttpError(403, "The person who pays needs to choose the plan.");
    currency = user.currency;
    payerId = user.id;
    planTier = d.planTier;
    amount = planPrice(d.planTier, currency);
    label = plan(d.planTier)!.name;
  }
  const provider = providerFor(currency);
  const payment = await db.payment.create({ data: { payerId, bookingId, planTier, provider, amount, currency, isSandbox: !isLive(provider) } });
  const { start, ref } = await startCheckout(payment, label);
  if (ref) await db.payment.update({ where: { id: payment.id }, data: { providerRef: ref } });
  return { paymentId: payment.id, provider, amount, currency, label, start };
});
