import type { Metadata } from "next";
import { ActionButton } from "@/components/ActionButton";
import { CalendarList } from "@/components/CalendarList";
import { InviteForm, RightsEditor, TaskList } from "@/components/FamilyTools";
import { EasyBar } from "@/components/MemberShell";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { PageHead } from "@/components/bits";
import { calendar } from "@/lib/circle";
import { ALL_RIGHTS, CAN, CAN_KEYS } from "@/lib/circle-rules";
import { db } from "@/lib/db";
import { firstName, fmtDate, istDate } from "@/lib/format";
import { withParent } from "@/lib/member";
import { taskViews } from "@/lib/tasks";
import { LoginPhone } from "@/components/LoginPhone";
import { phoneReady } from "@/lib/phone-code";

export const metadata: Metadata = { title: "Family circle" };

export default async function Page() {
  const { user, parents, parent } = await withParent();
  const [people, tasks, items, payer] = await Promise.all([
    db.familyLink.findMany({ where: { parentId: parent.id }, orderBy: { createdAt: "asc" } }), taskViews(parent.id), calendar(parent.id, ALL_RIGHTS, true), db.user.findUniqueOrThrow({ where: { id: parent.payerId } }),
  ]);
  const name = firstName(parent.fullName);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-28">
      <EasyBar user={user} parent={parent} />
      <PageHead title="Family circle" sub={`Share the looking after of ${name} with brothers, sisters and others you trust.`}><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /></PageHead>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <section className="card p-5"><h2 className="display mb-3 text-3xl">To do</h2><TaskList parentId={parent.id} tasks={tasks} today={istDate()} /></section>
          <section className="card p-5"><h2 className="display mb-1 text-3xl">Coming up</h2><CalendarList items={items} /></section>
        </div>
        <section className="card p-5"><h2 className="display mb-3 text-3xl">Who is in the circle</h2>
          <ul className="divide-y divide-line">
            <li className="py-3"><strong>{payer.name}</strong><span className="block text-sm text-muted">Set up the account. Sees and changes everything.</span></li>
            {people.map((l) => {
              const waiting = !l.joinedAt, late = waiting && l.codeExpires! < new Date();
              return <li key={l.id} className="py-3"><p className="flex flex-wrap items-center gap-2"><strong>{l.name}</strong> <span className="text-sm text-muted">{l.relation}</span> <span className={`tag ${waiting ? "tag-clay" : "tag-teal"}`}>{late ? "Invitation ran out" : waiting ? "Invited" : `Joined ${fmtDate(l.joinedAt!)}`}</span></p>
                <p className="text-sm">Sees: {CAN_KEYS.filter((k) => l[k]).map((k) => CAN[k].label.toLowerCase()).join(", ") || "only the to-do list"}.</p>
                <details className="mt-1"><summary className="link cursor-pointer">Change what {firstName(l.name)} sees</summary><div className="mt-2 space-y-3"><RightsEditor id={l.id} name={l.name} rights={{ seeVisits: l.seeVisits, seeHealth: l.seeHealth, seeDocuments: l.seeDocuments, seeSpending: l.seeSpending, getAlerts: l.getAlerts }} /><ActionButton url={`/api/family/${l.id}`} method="DELETE" confirm={`Take ${l.name} out of the circle? They will see nothing more.`}>{waiting ? "Cancel the invitation" : `Remove ${firstName(l.name)}`}</ActionButton></div></details></li>;
            })}
          </ul>
          <details className="mt-4"><summary className="link cursor-pointer">Invite someone</summary><div className="mt-4"><InviteForm parentId={parent.id} member={name} /></div></details>
          {user.id === parent.payerId && parent.relation !== "Self" && phoneReady() && <details className="mt-4"><summary className="link cursor-pointer">Let {name} sign in on their own phone</summary><div className="mt-4"><LoginPhone parentId={parent.id} name={name} phone={parent.loginPhone ?? ""} joined={!!parent.userId} /></div></details>}
          <p className="mt-4 text-sm text-muted">Please ask {name} before you share their health or papers.</p>
        </section>
      </div>
    </div>
  );
}
