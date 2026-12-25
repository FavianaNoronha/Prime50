import type { Metadata } from "next";
import { ExternalLink, Phone } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { EasyBar } from "@/components/MemberShell";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { PageHead } from "@/components/bits";
import { db } from "@/lib/db";
import { firstName } from "@/lib/format";
import { withParent } from "@/lib/member";
import { CHECKED, schemesFor } from "@/lib/schemes";

export const metadata: Metadata = { title: "Government help" };

export default async function Page() {
  const { user, parents, parent } = await withParent();
  const { now, later } = schemesFor(parent.age), name = firstName(parent.fullName);
  const listed = (await db.familyTask.findMany({ where: { parentId: parent.id, doneAt: null }, select: { title: true } })).map((t) => t.title);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-28">
      <EasyBar user={user} parent={parent} />
      <PageHead title="Government help" sub={`Worth asking about for ${name}, who is ${parent.age}.`}><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /></PageHead>
      <p className="mb-6 rounded-[14px] bg-clay-soft p-4"><strong>This is a guide, not a promise.</strong> Only the office that runs each scheme can say if {name} qualifies. We checked these pages in {CHECKED}, and rules change. Never pay an agent, and never share an OTP.</p>
      <ul className="space-y-5">{now.map((s) => (
        <li key={s.key} className="card space-y-3 p-5">
          <h2 className="display text-3xl">{s.name}</h2><p>{s.what}</p><p><strong>Who it is for:</strong> {s.who}</p>
          {s.take.length > 0 && <div><p className="font-semibold">Keep ready:</p><ul className="list-disc pl-5">{s.take.map((t) => <li key={t}>{t}</li>)}</ul></div>}
          <p className="rounded-lg bg-sage p-3">{s.ask}</p>
          <div className="flex flex-wrap gap-2">{s.phone && <a className="btn btn-primary" href={`tel:${s.phone}`}><Phone size={18} aria-hidden /> Call {s.phone}</a>}<a className="btn btn-quiet" href={s.link} target="_blank" rel="noreferrer"><ExternalLink size={18} aria-hidden /> {s.linkName}</a>{listed.includes(s.task) ? <span className="tag tag-teal self-center">On the to-do list</span> : <ActionButton url="/api/tasks" method="POST" data={{ parentId: parent.id, title: s.task }}>Add to our to-do list</ActionButton>}</div>
        </li>
      ))}</ul>
      {later.length > 0 && <p className="mt-6 text-muted">Later: {later.map((s) => `${s.name} from age ${s.from}`).join(", ")}.</p>}
    </div>
  );
}
