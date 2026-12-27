import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/bits";
import { companionContext } from "@/lib/companion";
import { earnings, total } from "@/lib/earnings";
import { fmtDay, istDate, money } from "@/lib/format";
import { BankForm } from "@/components/HelperForms";
import { DEMO_MODE } from "@/lib/catalog";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Earnings" };
const noon = (day: string) => new Date(`${day}T12:00:00+05:30`);
const monthName = (m: string) => noon(`${m}-01`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

export default async function Page() {
  const { profile } = await companionContext();
  const all = await earnings(profile.id), today = istDate(), week = istDate(new Date(Date.now() - 6 * 86400_000));
  const [bank, payouts] = await Promise.all([db.helperBank.findUnique({ where: { companionId: profile.id } }), db.payout.findMany({ where: { companionId: profile.id }, orderBy: { createdAt: "desc" }, take: 12 })]);
  const unpaid = total(all.filter((e) => !e.paid));
  const months = [...new Set(all.map((e) => e.day.slice(0, 7)))];
  const sums: [string, number][] = [["Last 7 days", total(all.filter((e) => e.day >= week && e.day <= today))], ["This month", total(all.filter((e) => e.day.startsWith(today.slice(0, 7))))], ["All time", total(all)]];
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <PageHead title="Earnings" sub="What you have earned from visits. Our desk prepares payouts each week, for work up to Sunday." />
      <dl className="card grid grid-cols-3 divide-x divide-line text-center">{sums.map(([k, v]) => <div key={k} className="p-3"><dt className="text-sm text-muted">{k}</dt><dd className="font-mono text-lg font-semibold sm:text-2xl">{money(v, "INR")}</dd></div>)}</dl>
      <section className="card p-5"><p className="flex justify-between gap-3 text-lg"><span>Not paid out yet</span><strong className="font-mono">{money(unpaid, "INR")}</strong></p>
        {payouts.length > 0 && <ul className="mt-3 divide-y divide-line border-t border-line">{payouts.map((p) => <li key={p.id} className="flex justify-between gap-3 py-3"><span>Up to {fmtDay(noon(p.upTo))}<span className="block text-sm text-muted">{p.status === "SENT" ? `Sent ${fmtDay(p.sentAt!)}. Reference ${p.reference}` : "Being sent"}</span></span><span className="font-mono">{money(p.amount, "INR")}</span></li>)}</ul>}</section>
      <section className="card p-5"><h2 className="mb-3 font-semibold">Where we send your money</h2><BankForm hint={bank?.hint ?? null} demo={DEMO_MODE} /></section>
      {all.some((e) => e.waiting) && <p className="rounded-[14px] bg-clay-soft p-4">Send the report for a finished visit and its pay is added.</p>}
      {months.length ? months.map((m) => { const list = all.filter((e) => e.day.startsWith(m)); return (
        <section key={m} className="card p-5"><h2 className="flex justify-between gap-3 font-semibold"><span>{monthName(m)}</span><span className="font-mono">{money(total(list), "INR")}</span></h2>
          <ul className="mt-2 divide-y divide-line">{list.map((e) => <li key={e.id} className="flex justify-between gap-3 py-3"><span>{e.what}, {e.who}<span className="block text-sm text-muted">{fmtDay(noon(e.day))}{e.waiting ? ". Report needed" : e.paid ? ". Paid out" : ""}</span></span><span className={`font-mono ${e.waiting ? "text-muted" : ""}`}>{money(e.amount, "INR")}</span></li>)}</ul>
        </section>); }) : <Empty>Finished visits show here with what you earned.</Empty>}
    </div>
  );
}
