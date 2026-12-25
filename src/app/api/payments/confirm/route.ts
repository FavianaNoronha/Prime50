import { z } from "zod";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { db } from "@/lib/db";
import { verifyPayment } from "@/lib/payments";
import { paymentFailed, settlePayment } from "@/lib/settle";

const schema = z.object({
  paymentId: z.string(),
  failed: z.boolean().optional(),
  razorpayPaymentId: z.string().optional(),
  razorpaySignature: z.string().optional(),
});

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const d = await body(req, schema);
  const mine = user.role === "PAYER" ? { payerId: user.id } : { booking: { parent: { userId: user.id } } };
  const p = await db.payment.findFirst({ where: { id: d.paymentId, ...mine } });
  if (!p) throw new HttpError(404, "Payment not found.");
  if (p.status === "PAID") return { paid: true };
  if (d.failed || !(await verifyPayment(p, d))) {
    const { goesAhead } = await paymentFailed(p);
    throw new HttpError(402, goesAhead ? "The payment did not go through, but the visit still goes ahead. We have sent you a link to pay later." : "The payment did not go through. Nothing was charged. You can try again.");
  }
  await settlePayment(p);
  return { paid: true };
});
