import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AreaForm } from "@/components/AreaForm";
import { Empty, PageHead } from "@/components/bits";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { staffPage } from "@/lib/staff";
import { AREAS, AREA_KEYS, isOwner } from "@/lib/staff-rules";

export const metadata: Metadata = { title: "Team access" };

export default async function Page() {
  const me = await staffPage();
  if (!isOwner(me)) redirect("/admin");
  const [staff, looks] = await Promise.all([db.user.findMany({ where: { role: "ADMIN" }, orderBy: { name: "asc" } }), db.staffLook.findMany({ orderBy: { createdAt: "desc" }, take: 50 })]);
  return (
    <>
      <PageHead title="Team access" sub="Customer, helper and money records are kept apart. Give each person only what their work needs." />
      <dl className="mb-6 grid gap-3 md:grid-cols-3">{AREA_KEYS.map((a) => <div key={a} className="card p-4"><dt className="font-semibold">{AREAS[a].name}</dt><dd className="text-sm">{AREAS[a].what}</dd></div>)}</dl>
      <ul className="space-y-3">{staff.map((s) => <li key={s.id} className="card flex flex-wrap items-center justify-between gap-4 p-4"><div><p className="font-semibold">{s.name}{s.id === me.id && " (you)"}</p><p className="text-sm text-muted">{s.email}</p></div>{s.id === me.id ? <p>Everything</p> : <AreaForm id={s.id} name={s.name} areas={s.staffAreas?.split(",") ?? [...AREA_KEYS]} />}</li>)}</ul>
      <h2 className="mb-1 mt-8 font-semibold">Who opened private records</h2><p className="mb-3 text-sm text-muted">Member files, helper papers and bank details. Nobody can switch this off here.</p>
      {looks.length ? <div className="card overflow-x-auto"><table className="data"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Record</th></tr></thead><tbody>{looks.map((l) => <tr key={l.id}><td>{fmtDateTime(l.createdAt)}</td><td>{l.staffName}</td><td>{l.what}</td><td className="font-mono text-sm">{l.aboutId.slice(-6)}</td></tr>)}</tbody></table></div> : <Empty>Nobody has opened one yet.</Empty>}
    </>
  );
}
