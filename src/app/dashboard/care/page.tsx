import { BRAND } from "@/lib/catalog";
import type { Metadata } from "next";
import { CareChat } from "@/components/CareChat";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { Avatar, Empty, PageHead } from "@/components/bits";
import { openChat } from "@/lib/care-chat";
import { db } from "@/lib/db";
import { firstName } from "@/lib/format";
import { withParent } from "@/lib/member";
import { Feed } from "@/components/Feed";

export const metadata: Metadata = { title: "Care manager" };

export default async function Page() {
  const { user, parents, parent } = await withParent();
  const [manager, items, sent] = await Promise.all([parent.careManagerId ? db.user.findUnique({ where: { id: parent.careManagerId } }) : null, openChat(parent.id, false), db.notificationLog.findMany({ where: { parentId: parent.id, userId: parent.payerId }, orderBy: { createdAt: "desc" }, take: 6 })]);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-28">
      <PageHead title="Care manager" sub={`One person at ${BRAND} who knows ${firstName(parent.fullName)}, for questions that can wait a little.`}><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /></PageHead>
      <p className="mb-6 rounded-[14px] bg-sos-soft p-4"><strong>Not for emergencies.</strong> If someone is in danger, call <a className="link" href="tel:112">112</a> or use the SOS button.</p>
      {manager ? <section className="card mb-6 flex flex-wrap items-center gap-4 p-5"><Avatar name={manager.name} /><div className="min-w-0 flex-1 basis-40"><p className="text-lg font-semibold">{manager.name}</p><p className="text-sm text-muted">Looks after {firstName(parent.fullName)}</p></div>{manager.phone && <a className="btn btn-quiet" href={`tel:${manager.phone.replace(/\s/g, "")}`}>Call {firstName(manager.name)}</a>}</section> : <div className="mb-6"><Empty>Our team has not chosen a care manager for {firstName(parent.fullName)} yet. You will see their name here.</Empty></div>}
      {(manager || items.length > 0) && <section className="card p-5"><CareChat parentId={parent.id} items={items} team={false} canWrite={!!manager} /><p className="mt-3 text-sm text-muted">Please do not send a bank PIN, an OTP or a full Aadhaar number.</p></section>}
      {user.id === parent.payerId && <section className="card mt-6 p-5"><h2 className="mb-3 text-lg font-semibold">Updates we sent you</h2><Feed items={sent} /></section>}
    </div>
  );
}
