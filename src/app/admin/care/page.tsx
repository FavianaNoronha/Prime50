import type { Metadata } from "next";
import Link from "next/link";
import { SecretForm } from "@/components/AdminBits";
import { CarePick } from "@/components/CarePick";
import { LiveRefresh } from "@/components/LiveRefresh";
import { PageHead } from "@/components/bits";
import { staffPage } from "@/lib/staff";
import { CITIES } from "@/lib/catalog";
import { db } from "@/lib/db";
import { fmtDay, fmtTime } from "@/lib/format";

export const metadata: Metadata = { title: "Care managers" };

export default async function Page() {
  await staffPage("CUSTOMERS");
  const [members, team, unread] = await Promise.all([
    db.parentProfile.findMany({ include: { payer: true, careMessages: { orderBy: { createdAt: "desc" }, take: 1 } }, orderBy: { fullName: "asc" } }),
    db.user.findMany({ where: { role: "ADMIN" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.careMessage.groupBy({ by: ["parentId"], where: { fromTeam: false, readAt: null }, _count: true }),
  ]);
  const waiting = (id: string) => unread.find((u) => u.parentId === id)?._count ?? 0;
  return (
    <>
      <LiveRefresh />
      <PageHead title="Care managers" sub="Each family should know one person by name. Unread messages come first." />
      <ul className="space-y-3">{members.sort((a, b) => waiting(b.id) - waiting(a.id)).map((m) => (
        <li key={m.id} className="card flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="min-w-0"><p className="flex flex-wrap items-center gap-2 font-semibold">{m.fullName}, {m.age}{waiting(m.id) > 0 && <span className="tag tag-clay">{waiting(m.id)} to answer</span>}</p><p className="text-sm text-muted">{CITIES[m.city].label}. Family: {m.payer.name}</p>{m.careMessages[0] && <p className="text-sm text-muted">Last message {fmtDay(m.careMessages[0].createdAt)}, {fmtTime(m.careMessages[0].createdAt)}</p>}</div>
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2"><CarePick parentId={m.id} member={m.fullName} current={m.careManagerId} team={team} /><Link href={`/admin/care/${m.id}`} className="btn btn-quiet">Open chat</Link></div>
        </li>
      ))}</ul>
      <details className="card mt-6 p-5"><summary className="link cursor-pointer">Add a care manager</summary><p className="my-3 text-sm">They sign in to this desk and can see everything on it, so add only people on your team.</p>
        <SecretForm url="/api/admin/care" submit="Add"><div className="grid gap-3 sm:grid-cols-3">{[["name", "Name", "text"], ["email", "Email", "email"], ["phone", "Phone", "tel"]].map(([n, l, t]) => <div key={n}><label className="label" htmlFor={`cm-${n}`}>{l}</label><input id={`cm-${n}`} name={n} type={t} className="field" required /></div>)}</div></SecretForm>
      </details>
    </>
  );
}
