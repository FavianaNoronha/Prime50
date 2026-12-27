import type { Metadata } from "next";
import { ActionButton } from "@/components/ActionButton";
import { JsonForm } from "@/components/JsonForm";
import { Empty, PageHead } from "@/components/bits";
import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { mayOpen } from "@/lib/staff-rules";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Corporate" };

export default async function Page() {
  const user = await requirePage("ADMIN", "HR_ADMIN");
  if (user.role === "ADMIN" && !mayOpen(user, "MONEY")) redirect("/admin");
  const admin = user.role === "ADMIN";
  const rows = await db.corporateAccount.findMany({ where: admin ? {} : { id: user.corporateAccountId ?? "none" }, orderBy: { createdAt: "desc" } });
  return (
    <>
      <PageHead title="Corporate accounts" sub="Each employee uses one seat the first time they book with the code." />
      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="space-y-3">
          {rows.length ? rows.map((c) => (
            <article key={c.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold">{c.companyName}</p><p className="font-mono text-lg">{c.benefitCode}</p><p className="text-sm text-muted">{c.discountPercent}% off visits. {c.contactEmail}</p></div>{admin && <ActionButton key={String(c.isActive)} url={`/api/admin/corporate/${c.id}`} data={{ isActive: !c.isActive }}>{c.isActive ? "Pause code" : "Turn on"}</ActionButton>}</div>
              <div className="mt-4 flex justify-between text-sm"><span>Seats used</span><span className="font-mono">{c.seatsUsed} of {c.seatsTotal}</span></div><div className="mt-1 h-2.5 overflow-hidden rounded bg-mist"><div className="h-full bg-teal" style={{ width: `${Math.min(100, (c.seatsUsed / c.seatsTotal) * 100)}%` }} /></div>
              {!c.isActive && <p className="mt-2 text-sm font-semibold text-clay-deep">Paused. New bookings cannot use this code.</p>}
            </article>
          )) : <Empty>No accounts yet.</Empty>}
        </section>
        {admin && <section className="card p-5"><h2 className="mb-3 font-semibold">New account</h2>
          <JsonForm url="/api/admin/corporate" numbers={["seatsTotal", "discountPercent"]} submit="Create account" done="Account created">
            {([["companyName", "Company", "text", ""], ["contactEmail", "HR contact email", "email", ""], ["benefitCode", "Benefit code", "text", ""], ["seatsTotal", "Seats", "number", "50"], ["discountPercent", "Discount %", "number", "25"]] as const).map(([n, l, t, v]) => <div key={n}><label className="label" htmlFor={n}>{l}</label><input id={n} name={n} type={t} defaultValue={v} min={t === "number" ? 1 : undefined} className="field" required /></div>)}
          </JsonForm></section>}
      </div>
    </>
  );
}
