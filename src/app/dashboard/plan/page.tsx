import type { Metadata } from "next";
import { Check } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { PayButton } from "@/components/Checkout";
import { EasyBar } from "@/components/MemberShell";
import { PageHead } from "@/components/bits";
import { activePlan } from "@/lib/bookings";
import { PLANS, plan, planPrice } from "@/lib/catalog";
import { db } from "@/lib/db";
import { fmtDate, money } from "@/lib/format";
import { withParent } from "@/lib/member";
import { RENEW_DAYS } from "@/lib/plan-reminders";

export const metadata: Metadata = { title: "Plan" };

export default async function Page() {
  const { user, parent } = await withParent();
  const payer = await db.user.findUniqueOrThrow({ where: { id: parent.payerId }, include: { corporateAccount: true, payments: { where: { status: "PAID" }, orderBy: { createdAt: "desc" }, take: 10 } } });
  const sub = await activePlan(payer.id);
  const isPayer = user.id === payer.id;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-28">
      <EasyBar user={user} parent={parent} />
      <PageHead title="Plan" sub={sub ? `${plan(sub.planTier)!.name}. ${sub.creditsRemaining} visits left. Runs to ${fmtDate(sub.renewsAt)}.` : "You pay for each visit. A plan costs less if you book most weeks."}>
        {sub && isPayer && <ActionButton url="/api/subscription" method="DELETE" confirm="Cancel this plan? Unused visits will be lost.">Cancel plan</ActionButton>}
      </PageHead>
      {payer.goodwillCredit > 0 && <p className="mb-5 rounded-lg bg-sage p-3">You have {money(payer.goodwillCredit, payer.currency)} goodwill credit. It comes off your next paid visit by itself.</p>}
      {payer.corporateAccount && <p className="mb-5 rounded-lg bg-sage p-3">Your {payer.corporateAccount.companyName} benefit gives {payer.corporateAccount.discountPercent}% off single visits. Use code {payer.corporateAccount.benefitCode} when you book.</p>}
      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.filter((p) => p.id !== "PAY_PER_VISIT").map((p) => (
          <article key={p.id} className="card flex flex-col p-5"><h2 className="font-semibold">{p.name}</h2><p className="mt-2"><span className="font-mono text-2xl font-semibold">{money(planPrice(p.id, payer.currency), payer.currency)}</span> <span className="text-sm text-muted">{p.period}</span></p><ul className="mb-5 mt-4 space-y-2 text-sm">{p.points.map((x) => <li key={x} className="flex gap-2"><Check size={17} className="mt-0.5 shrink-0 text-teal" aria-hidden />{x}</li>)}</ul>
            <div className="mt-auto">{sub?.planTier === p.id ? <><p className="tag tag-teal">Your plan</p>{isPayer && sub.renewsAt.getTime() - Date.now() < RENEW_DAYS * 86400_000 && <div className="mt-3"><PayButton what={{ kind: "plan", planTier: p.id }} currency={payer.currency} className="btn btn-primary w-full">Renew for another month</PayButton></div>}</> : isPayer ? <PayButton what={{ kind: "plan", planTier: p.id }} currency={payer.currency} className="btn btn-quiet w-full">{sub ? "Switch to this" : "Choose"}</PayButton> : <p className="text-sm text-muted">Ask {payer.name} to change the plan.</p>}</div>
          </article>
        ))}
      </div>
      {isPayer && payer.payments.length > 0 && <section className="only-family mt-8"><h2 className="mb-2 font-semibold text-muted">Payments</h2><div className="card overflow-x-auto"><table className="data"><thead><tr><th>Date</th><th>For</th><th>Amount</th><th>Through</th></tr></thead><tbody>{payer.payments.map((p) => <tr key={p.id}><td>{fmtDate(p.createdAt)}</td><td>{p.planTier ? plan(p.planTier)!.name : "Visit"}</td><td className="font-mono">{money(p.amount, p.currency)}</td><td>{p.provider === "RAZORPAY" ? "Razorpay" : "Stripe"}{p.method && `, ${{ UPI: "UPI", CARD: "card", NETBANKING: "net banking", WALLET: "wallet" }[p.method]}`}{p.isSandbox && " (sandbox)"}</td></tr>)}</tbody></table></div></section>}
    </div>
  );
}
