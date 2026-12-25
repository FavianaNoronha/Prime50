import type { Metadata } from "next";
import { EasyBar } from "@/components/MemberShell";
import { ScamForm } from "@/components/ScamForm";
import { PageHead } from "@/components/bits";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { withParent } from "@/lib/member";

export const metadata: Metadata = { title: "Scam Shield" };

export default async function Page() {
  const { user, parent } = await withParent();
  const checks = await db.scamCheckRequest.findMany({ where: { parentId: parent.id }, orderBy: { createdAt: "desc" }, take: 20 });
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-28">
      <EasyBar user={user} parent={parent} />
      <PageHead title="Scam Shield" sub="Paste a message or describe a call. You get an answer at once, and a person calls back if it looks risky." />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="card p-5"><ScamForm parentId={parent.id} /></div>
        <section><h2 className="mb-3 font-semibold text-muted">Earlier checks</h2>
          {checks.length ? <ul className="space-y-3">{checks.map((c) => <li key={c.id} className="card p-4"><div className="flex flex-wrap justify-between gap-2"><span className={`tag ${c.aiRiskLevel === "HIGH" ? "tag-red" : "tag-clay"}`}>{c.aiRiskLevel === "HIGH" ? "High risk" : "Be careful"}</span><span className="text-sm text-muted">{fmtDateTime(c.createdAt)}</span></div><p className="mt-2 line-clamp-3">&ldquo;{c.submittedText}&rdquo;</p><p className="mt-2 text-sm text-ink-2">{c.humanVerdictNote ? <><strong>Our team:</strong> {c.humanVerdictNote}</> : "Waiting for our team to call back."}</p></li>)}</ul> : <p className="text-muted">Nothing risky so far.</p>}
        </section>
      </div>
    </div>
  );
}
