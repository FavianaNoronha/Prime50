import Link from "next/link";
import { db } from "@/lib/db";
import { memberContext } from "@/lib/member";
import { verifyPayment } from "@/lib/payments";
import { settlePayment } from "@/lib/settle";

/** Stripe sends people back here. The payment is checked with Stripe before anything is unlocked. */
export default async function Page({ searchParams }: { searchParams: Promise<{ payment?: string }> }) {
  const { user } = await memberContext();
  const { payment: id } = await searchParams;
  const p = id ? await db.payment.findFirst({ where: { id, isSandbox: false, OR: [{ payerId: user.id }, { booking: { parent: { userId: user.id } } }] } }) : null;
  const paid = !!p && (p.status === "PAID" || (await verifyPayment(p, {})));
  if (p && paid) await settlePayment(p);
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-14">
      <h1 className="display text-4xl">{paid ? "Payment received" : "We could not confirm the payment"}</h1>
      <p>{paid ? "Thank you. Everything is up to date." : "If money left your account, it will show here within a few minutes. Refresh this page to check again."}</p>
      <Link href={p?.bookingId ? `/dashboard/visits/${p.bookingId}` : "/dashboard/plan"} className="btn btn-primary">Continue</Link>
    </div>
  );
}
