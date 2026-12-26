import { BRAND } from "@/lib/catalog";
import type { Metadata } from "next";
import { Check } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { EasyBar } from "@/components/MemberShell";
import { ConnectPhone, PracticeChat } from "@/components/WhatsappTools";
import { PageHead } from "@/components/bits";
import { db } from "@/lib/db";
import { firstName, fmtDate } from "@/lib/format";
import { withParent } from "@/lib/member";
import { whatsappLive } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "WhatsApp" };

export default async function Page() {
  const { user, parents, parent } = await withParent();
  const links = await db.whatsappLink.findMany({ where: { phone: { not: null }, OR: [{ userId: user.id }, { parentId: { in: parents.map((p) => p.id) } }] }, include: { parent: true, user: true }, orderBy: { linkedAt: "desc" } });
  const mine = links.some((l) => l.userId === user.id && (user.role === "PARENT" ? l.parentId === parent.id : !l.parentId));
  const others = user.role === "PAYER" ? parents.filter((p) => p.relation !== "Self" && !links.some((l) => l.parentId === p.id)) : [];
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-28">
      <EasyBar user={user} parent={parent} />
      <PageHead title="WhatsApp" sub={`Forward a prescription, a lab report or a worrying message, and ${BRAND} takes it from there.`} />
      <div className="space-y-6">
        {!whatsappLive() && <p className="rounded-[14px] bg-clay-soft p-4"><strong>Not connected to WhatsApp yet.</strong> {BRAND} needs its own WhatsApp Business account first. {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && "Until then, you can try it in the practice chat below."}</p>}
        <section className="card p-5"><h2 className="display mb-3 text-3xl">What you can send</h2>
          <ul className="space-y-2">{["Prescriptions, lab reports, discharge papers and insurance cards. They are filed in Documents.", "A message or screenshot that feels wrong. You get a scam check straight away.", "Medicines we read from a paper wait for your approval. The list never changes by itself."].map((t) => <li key={t} className="flex gap-2"><Check size={20} className="mt-0.5 shrink-0 text-teal" aria-hidden />{t}</li>)}</ul>
          <p className="mt-4 rounded-lg bg-sage p-3 text-sm">Please never send a bank PIN, an OTP or a full Aadhaar number. Only phones connected here can send anything in. Others get a polite no.</p>
        </section>
        <section className="card p-5"><h2 className="display mb-3 text-3xl">Connected phones</h2>
          {links.length ? <ul className="mb-4 divide-y divide-line">{links.map((l) => <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><strong>{l.parent?.fullName ?? l.user.name}</strong><span className="block text-sm text-muted">Number ending {l.phone!.slice(-4)}, since {fmtDate(l.linkedAt!)}</span></span><ActionButton url="/api/whatsapp/link" method="DELETE" data={{ id: l.id }} confirm="Disconnect this phone? It will get no more messages.">Disconnect</ActionButton></li>)}</ul> : <p className="mb-4 text-muted">No phone is connected.</p>}
          <div className="flex flex-wrap items-start gap-3">{!mine && <ConnectPhone label="Connect my phone" />}{others.map((p) => <ConnectPhone key={p.id} parentId={p.id} label={`Connect ${firstName(p.fullName)}’s phone`} />)}</div>
          <p className="mt-3 text-sm text-muted">By connecting, you agree to get visit, medicine and safety messages from {BRAND} on WhatsApp. Send STOP at any time to end it.</p>
        </section>
        {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && <section className="card p-5"><h2 className="display text-3xl">Practice chat</h2><p className="mb-4 text-sm text-muted">For trying this out. Nothing goes to WhatsApp, but papers you send here really are filed.</p><PracticeChat /></section>}
      </div>
    </div>
  );
}
