import { BRAND } from "@/lib/catalog";
import type { Metadata } from "next";
import { EasyBar } from "@/components/MemberShell";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { SpendingList } from "@/components/Spending";
import { Empty, PageHead } from "@/components/bits";
import { db } from "@/lib/db";
import { firstName, istDate, money } from "@/lib/format";
import { withParent } from "@/lib/member";

export const metadata: Metadata = { title: "Spending" };

export default async function Page() {
  const { user, parents, parent } = await withParent();
  const rows = await db.visitExpense.findMany({ where: { parentId: parent.id }, orderBy: { createdAt: "desc" } });
  const sum = (list: typeof rows) => list.reduce((n, e) => n + e.amountInr, 0);
  const month = istDate().slice(0, 7), owed = rows.filter((e) => !e.paidBackAt);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-28">
      <EasyBar user={user} parent={parent} />
      <PageHead title="Spending" sub={`What companions paid for ${firstName(parent.fullName)} on visits, in rupees.`}><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /></PageHead>
      <dl className="mb-6 grid grid-cols-2 gap-3">{[["This month", sum(rows.filter((e) => istDate(e.createdAt).startsWith(month)))], ["Still to pay back", sum(owed)]].map(([k, v]) => <div key={k} className="card p-4"><dt className="text-sm text-muted">{k}</dt><dd className="font-mono text-2xl font-semibold">{money(v as number, "INR")}</dd></div>)}</dl>
      {rows.length ? <section className="card px-5 py-2"><SpendingList items={rows} can="settle" /></section> : <Empty>Nothing yet. When a companion buys medicines or pays a fee, it appears here with the receipt.</Empty>}
      <p className="mt-4 text-sm text-muted">Pay the companion back directly, by UPI or cash. {BRAND} keeps the list and does not move this money.</p>
    </div>
  );
}
