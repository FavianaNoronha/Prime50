import { BRAND } from "@/lib/catalog";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/ActionButton";
import { Empty, PageHead } from "@/components/bits";
import { staffPage } from "@/lib/staff";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { mayOpen } from "@/lib/staff-rules";

export const metadata: Metadata = { title: "Messages" };
const TABS = [["", "All"], ["CONTACT", "Contact"], ["CAREER", "Job applications"]] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const me = await staffPage("CUSTOMERS", "HELPERS"), may = [...(mayOpen(me, "CUSTOMERS") ? ["CONTACT"] : []), ...(mayOpen(me, "HELPERS") ? ["CAREER"] : [])];
  const asked = (await searchParams).kind, kind = TABS.find(([k]) => k === asked)?.[0] ?? "";
  // Not answered yet comes first.
  const list = (await db.enquiry.findMany({ where: { kind: { in: kind ? may.filter((m) => m === kind) : may } }, orderBy: { createdAt: "desc" }, take: 200 })).sort((a, b) => Number(!!a.answeredAt) - Number(!!b.answeredAt));
  return (
    <>
      <PageHead title="Messages" sub="From the Contact and Careers pages. Reply by email or phone, then mark it answered." />
      <nav aria-label="Kind of message" className="mb-5 flex flex-wrap gap-2">{TABS.map(([k, l]) => <Link key={k} href={k ? `/admin/messages?kind=${k}` : "/admin/messages"} aria-current={k === kind ? "page" : undefined} className={`btn ${k === kind ? "btn-primary" : "btn-quiet"}`}>{l}</Link>)}</nav>
      {list.length ? <ul className="space-y-4">{list.map((e) => (
        <li key={e.id} className={`card p-5 ${e.answeredAt ? "bg-mist" : ""}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0"><p className="text-lg font-semibold">{e.name} <span className={`tag ${e.kind === "CAREER" ? "tag-clay" : "tag-teal"}`}>{e.kind === "CAREER" ? "Job" : "Contact"}</span></p><p className="font-semibold">{e.topic}</p>
              <p className="break-words"><a className="link" href={`mailto:${e.email}?subject=${encodeURIComponent(`${BRAND}: ${e.topic}`)}`}>{e.email}</a>{e.phone && <>, <a className="link" href={`tel:${e.phone.replace(/\s/g, "")}`}>{e.phone}</a></>}</p>
              {e.city && <p className="text-sm">{e.city}. Speaks {e.languages}</p>}</div>
            <p className="text-sm text-muted">{fmtDate(e.createdAt)}</p>
          </div>
          <p className="mt-3 whitespace-pre-line break-words">{e.message}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {e.cvUrl && <a className="btn btn-quiet" href={e.cvUrl} target="_blank" rel="noreferrer">Open CV</a>}
            <ActionButton url={`/api/admin/enquiries/${e.id}`} data={{ answered: !e.answeredAt }} className={`btn ${e.answeredAt ? "btn-quiet" : "btn-primary"}`}>{e.answeredAt ? "Not answered yet" : "Mark answered"}</ActionButton>
            <ActionButton url={`/api/admin/enquiries/${e.id}`} method="DELETE" confirm="Delete this message for good? The CV is deleted too.">Delete</ActionButton>
            {e.answeredAt && <span className="text-sm text-muted">Answered by {e.answeredBy}, {fmtDate(e.answeredAt)}</span>}
          </div>
        </li>))}</ul> : <Empty>Nothing here yet.</Empty>}
    </>
  );
}
