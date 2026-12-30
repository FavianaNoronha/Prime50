import type { Metadata } from "next";
import Link from "next/link";
import { FileText, MessageCircle } from "lucide-react";
import { AddDocument, DocumentCard } from "@/components/DocumentCard";
import { MedProposals } from "@/components/MedProposals";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { Empty, PageHead } from "@/components/bits";
import { DOC_KEYS, ESSENTIALS, docName, expiry } from "@/lib/doc-rules";
import { db } from "@/lib/db";
import { firstName, fmtDate, fmtDateTime } from "@/lib/format";
import { withParent } from "@/lib/member";
import { switchesFor } from "@/lib/switches";

export const metadata: Metadata = { title: "Documents" };

const did = (action: string) => {
  const [word, days] = action.split("_");
  if (word === "REMINDED") return days === "0" ? "Reminder sent: it runs out today or has run out" : `Reminder sent: under ${days} days left`;
  return ({ ADDED: "Added", CHANGED: "Details changed", NEW_FILE: "File replaced", REMOVED: "Deleted", OPENED: "Opened in an emergency" } as Record<string, string>)[action] ?? action;
};

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string; q?: string }> }) {
  const { user, parents, parent } = await withParent();
  const { type, q = "" } = await searchParams;
  const [all, events, proposals, reports] = await Promise.all([
    db.emergencyVaultDoc.findMany({ where: { parentId: parent.id }, orderBy: { createdAt: "desc" } }),
    db.docEvent.findMany({ where: { parentId: parent.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    db.medProposal.findMany({ where: { parentId: parent.id, status: "PENDING" }, orderBy: { createdAt: "asc" } }),
    db.booking.findMany({ where: { parentId: parent.id, report: { publishedToFamilyAt: { not: null }, prescriptionImageUrl: { not: null } } }, include: { report: true }, orderBy: { scheduledAt: "desc" }, take: 20 }),
  ]);
  const on = await switchesFor(parent.city);
  const name = firstName(parent.fullName), words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const docs = all.filter((d) => (!type || d.docType === type) && words.every((w) => `${d.title} ${docName(d.docType)} ${d.providerOrPolicyNo ?? ""} ${d.notes ?? ""}`.toLowerCase().includes(w)));
  const urgent = all.filter((d) => ["soon", "expired"].includes(expiry(d.expiresOn).state));
  const missing = ESSENTIALS.filter((t) => !all.some((d) => d.docType === t));
  const used = DOC_KEYS.filter((t) => all.some((d) => d.docType === t));
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 pb-28">
      <PageHead title="Documents" sub={`Every paper for ${name}, in one private place.`}><div className="flex flex-wrap gap-2"><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /><AddDocument parentId={parent.id} name={name} /></div></PageHead>
      <div className="space-y-6">
        {on.whatsapp && <p className="flex gap-3 rounded-[14px] bg-sage p-4"><MessageCircle size={22} className="mt-0.5 shrink-0 text-teal" aria-hidden /><span>You can also send papers by WhatsApp, and they are filed here. <Link href="/dashboard/whatsapp" className="link">Set up WhatsApp</Link></span></p>}
        {proposals.length > 0 && <MedProposals items={proposals} docs={Object.fromEntries(all.filter((d) => d.fileUrl).map((d) => [d.id, d.fileUrl!]))} />}
        {urgent.length > 0 && <section className="rounded-[14px] bg-clay-soft p-4" aria-label="Needs renewing"><h2 className="font-semibold">Needs renewing</h2><ul>{urgent.map((d) => <li key={d.id}>{d.title}: {expiry(d.expiresOn).state === "expired" ? "ran out" : "runs out"} {fmtDate(d.expiresOn!)}</li>)}</ul></section>}
        {missing.length > 0 && <p className="rounded-[14px] border border-dashed border-[#8a9a93] p-4">Still missing: <strong>{missing.map((t) => ({ INSURANCE: "the insurance card", PRESCRIPTION: "the latest prescription", ID: "a masked ID card" } as Record<string, string>)[t] ?? docName(t)).join(", ")}</strong>.</p>}
        <section aria-label="All documents">
          {all.length > 3 && <form className="mb-3 flex flex-wrap items-end gap-3"><div className="min-w-48 flex-1"><label className="label" htmlFor="q">Find a paper</label><input id="q" name="q" type="search" className="field" defaultValue={q} placeholder="insurance, KMC, 2026" /></div><div><label className="label" htmlFor="type">Kind</label><select id="type" name="type" className="field" defaultValue={type ?? ""}><option value="">Everything</option>{used.map((t) => <option key={t} value={t}>{docName(t)}</option>)}</select></div><button className="btn btn-quiet">Find</button></form>}
          {docs.length ? <ul className="card divide-y divide-line">{docs.map((d) => <DocumentCard key={`${d.id}${d.updatedAt.getTime()}`} doc={d} />)}</ul> : <Empty>{all.length ? <>Nothing matches. <Link className="link" href="/dashboard/documents">Show everything</Link></> : "Nothing here yet. Add the insurance card first. It saves the most time at a hospital desk."}</Empty>}
        </section>
        {reports.length > 0 && <section className="card p-5"><h2 className="mb-2 font-semibold text-muted">Prescriptions from visits</h2><ul className="divide-y divide-line">{reports.map((b) => <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3"><FileText size={20} className="text-teal" aria-hidden /><span className="flex-1">{b.hospitalOrLocation}, {fmtDate(b.scheduledAt)}</span><a className="link" href={b.report!.prescriptionImageUrl!} target="_blank" rel="noreferrer">Open</a><Link className="link" href={`/dashboard/visits/${b.id}`}>Visit report</Link></li>)}</ul></section>}
        {events.length > 0 && <details className="card p-5"><summary className="cursor-pointer font-semibold">History: who did what, and when</summary><ul className="mt-3 divide-y divide-line">{events.map((e) => <li key={e.id} className="py-2 text-sm"><strong>{did(e.action)}</strong>: {e.title}<span className="block text-muted">{fmtDateTime(e.createdAt)}, {e.byName}</span></li>)}</ul></details>}
        <p className="text-sm text-muted">Files are encrypted, and only your family can open them. Our emergency desk sees only papers marked for emergencies.</p>
      </div>
    </div>
  );
}
