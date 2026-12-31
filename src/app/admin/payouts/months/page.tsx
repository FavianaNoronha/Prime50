import type { Metadata } from "next";
import Link from "next/link";
import { LevelTag, MonthPick, Statement } from "@/components/Pay";
import { PayoutNav } from "@/components/PayoutNav";
import { Empty, PageHead } from "@/components/bits";
import { istDate, money } from "@/lib/format";
import { monthForAll, payRules } from "@/lib/pay";
import { addMonths, isMonth, monthName, monthOf } from "@/lib/pay-rules";
import { staffPage } from "@/lib/staff";

export const metadata: Metadata = { title: "Helper pay by month" };

export default async function Page({ searchParams }: { searchParams: Promise<{ month?: string; helper?: string }> }) {
  await staffPage("MONEY");
  const q = await searchParams, now = monthOf(istDate()), month = isMonth(q.month) && q.month <= now ? q.month : now;
  const rules = await payRules(), rows = await monthForAll(month, rules), sum = (f: (s: (typeof rows)[number]["sheet"]) => number) => rows.reduce((n, r) => n + f(r.sheet), 0), one = rows.find((r) => r.c.id === q.helper);
  const inr = (n: number) => money(n, "INR");
  return (
    <>
      <PageHead title="Helper pay by month" sub="Visits done and pay for each helper." />
      <PayoutNav at="months" />
      <MonthPick month={month} base="/admin/payouts/months" months={[...new Set([...Array.from({ length: 6 }, (_, i) => addMonths(now, -i)), month])].map((m) => [m, monthName(m)])} />
      <dl className="my-6 grid grid-cols-2 gap-3 md:grid-cols-4">{[["Visits done", String(sum((s) => s.visits))], ["Helper pay", inr(sum((s) => s.pay))], ["Welfare fee, our cost", inr(sum((s) => s.gig))], ["Not yet in a payout", inr(sum((s) => s.unpaid))]].map(([k, v]) => <div key={k} className="card p-4"><dt className="text-sm text-muted">{k}</dt><dd className="font-mono text-2xl font-semibold">{v}</dd></div>)}</dl>
      {rows.length ? <div className="card overflow-x-auto"><table className="data"><thead><tr><th>Helper</th><th>Level now</th><th>Visits</th><th>Days</th><th>Families</th><th>Pay</th><th>List price of visits</th><th>Welfare fee</th><th>Not yet in a payout</th></tr></thead>
        <tbody>{rows.map(({ c, level, sheet: s }) => <tr key={c.id}><td><Link className="link" href={`/admin/payouts/months?month=${month}&helper=${c.id}#sheet`}>{c.user.name}</Link></td><td><LevelTag level={level} /></td><td className="font-mono">{s.visits}</td><td className="font-mono">{s.days}</td><td className="font-mono">{s.people}</td><td className="font-mono">{inr(s.pay)}</td><td className="font-mono">{inr(s.list)}</td><td className="font-mono">{inr(s.gig)}</td><td className="font-mono">{inr(s.unpaid)}</td></tr>)}</tbody></table></div> : <Empty>No helpers yet.</Empty>}
      <p className="mt-3 text-sm text-muted">The welfare fee is {rules.gigPct}% of helper pay. We pay it, and it is never taken from a helper. List price is before plans and codes, so less than that may have come in.</p>
      {one && <div id="sheet" className="mt-6 max-w-2xl scroll-mt-32"><Statement sheet={one.sheet} title={`${monthName(month)}, ${one.c.user.name}`} /></div>}
    </>
  );
}
