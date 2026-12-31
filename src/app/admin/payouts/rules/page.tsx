import type { Metadata } from "next";
import { PayRulesForm } from "@/components/PayRulesForm";
import { PayoutNav } from "@/components/PayoutNav";
import { PageHead } from "@/components/bits";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { payRules } from "@/lib/pay";
import { staffPage } from "@/lib/staff";
import { isOwner } from "@/lib/staff-rules";

export const metadata: Metadata = { title: "Rates and levels" };

export default async function Page() {
  const user = await staffPage("MONEY");
  const [rules, past] = await Promise.all([payRules(), db.payRule.findMany({ orderBy: { createdAt: "desc" }, take: 8 })]);
  return (
    <>
      <PageHead title="Rates and levels" sub="A change counts for visits accepted from then on. The pay on visits already accepted never changes." />
      <PayoutNav at="rules" />
      {!past.length && <p className="mb-6 rounded-[14px] bg-clay-soft p-4">These are the numbers recommended on 31 December 2026. Nobody has confirmed them yet. Save them once they are right for you.</p>}
      <PayRulesForm key={past[0]?.id ?? "start"} start={rules} may={isOwner(user)} />
      {past.length > 0 && <section className="mt-8"><h2 className="mb-2 font-semibold text-muted">Changes</h2><ul className="card divide-y divide-line px-4">{past.map((p) => <li key={p.id} className="py-3">{fmtDateTime(p.createdAt)}, {p.madeBy}</li>)}</ul></section>}
    </>
  );
}
