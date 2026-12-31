import type { Metadata } from "next";
import { MakePayouts, PayoutRow } from "@/components/PayoutTools";
import { Empty, PageHead } from "@/components/bits";
import { db } from "@/lib/db";
import { fmtDate, fmtDay, money } from "@/lib/format";
import { PayoutNav } from "@/components/PayoutNav";
import { payRules } from "@/lib/pay";
import { payUpTo } from "@/lib/pay-rules";
import { staffPage } from "@/lib/staff";

export const metadata: Metadata = { title: "Payouts" };
const noon = (d: string) => new Date(`${d}T12:00:00+05:30`);

export default async function Page() {
  await staffPage("MONEY");
  const include = { companion: { include: { user: true, bank: true } }, _count: { select: { items: true } } } as const;
  const [ready, sent] = await Promise.all([db.payout.findMany({ where: { status: "READY" }, include, orderBy: { createdAt: "asc" } }), db.payout.findMany({ where: { status: "SENT" }, include, orderBy: { sentAt: "desc" }, take: 30 })]);
  return (
    <>
      <PageHead title="Payouts" sub="What helpers have earned. Send each one from your bank first, then type its reference here. The app moves no money by itself."><MakePayouts upTo={fmtDay(noon(payUpTo((await payRules()).cycle)))} /></PageHead>
      <PayoutNav at="send" />
      <h2 className="mb-3 font-semibold text-muted">To send ({ready.length}){ready.length > 0 && `, ${money(ready.reduce((n, p) => n + p.amount, 0), "INR")}`}</h2>
      {ready.length ? <ul className="space-y-3">{ready.map((p) => <li key={p.id} className="card grid gap-4 p-5 md:grid-cols-2"><div><p className="text-lg font-semibold">{p.companion.user.name}</p><p className="font-mono text-2xl">{money(p.amount, "INR")}</p><p className="text-sm text-muted">{p.kind === "ADVANCE" ? "Advance," : `${p._count.items} ${p._count.items === 1 ? "item" : "items"},`} up to {fmtDay(noon(p.upTo))}. {p.kind === "ADVANCE" ? `Advance asked for by ${p.madeBy}` : `Prepared by ${p.madeBy}`}{p.advance > 0 && `. ${money(p.advance, "INR")} was already paid as an advance`}{p.gigFee > 0 && `. Welfare fee for us to pay: ${money(p.gigFee, "INR")}`}</p></div><PayoutRow id={p.id} hint={p.companion.bank?.hint ?? "none yet"} /></li>)}</ul> : <Empty>Nothing is waiting to be sent.</Empty>}
      {sent.length > 0 && <><h2 className="mb-3 mt-8 font-semibold text-muted">Sent</h2><div className="card overflow-x-auto"><table className="data"><thead><tr><th>Date</th><th>Helper</th><th>Amount</th><th>Reference</th><th>By</th></tr></thead><tbody>{sent.map((p) => <tr key={p.id}><td>{fmtDate(p.sentAt!)}</td><td>{p.companion.user.name}</td><td className="font-mono">{money(p.amount, "INR")}</td><td className="font-mono">{p.reference}</td><td>{p.sentBy}</td></tr>)}</tbody></table></div></>}
    </>
  );
}
