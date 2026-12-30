import type { Metadata } from "next";
import Link from "next/link";
import { CalendarHeart, ChevronRight, CreditCard, FileText, FolderHeart, HandHeart, HeartPulse, IdCard, Landmark, LifeBuoy, MessageCircle, Mic, Newspaper, PartyPopper, Pill, ReceiptText, ShieldAlert, Siren, UserPlus, UserRound, Users, type LucideIcon } from "lucide-react";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { SosButton } from "@/components/Sos";
import { TextSize } from "@/components/UiMode";
import { PageHead } from "@/components/bits";
import { BRAND } from "@/lib/catalog";
import { firstName } from "@/lib/format";
import { withParent } from "@/lib/member";
import { switchesFor } from "@/lib/switches";
import { isMember } from "@/lib/view";

export const metadata: Metadata = { title: "More" };
type Row = [string, LucideIcon, string] | false;

/** Everything that is not needed every day, in plain groups. Parts that are switched off are not listed. */
export default async function Page() {
  const { user, parents, parent } = await withParent();
  const on = await switchesFor(parent.city), me = isMember(user, parent), pays = user.role === "PAYER", name = firstName(parent.fullName);
  const home = user.role === "PARENT" ? "/parent" : "/dashboard";
  const groups: [string, Row[]][] = [
    ["Health", [
      me && [`${home}#medicines`, Pill, "Today's medicines"],
      me && ["/dashboard/visits", CalendarHeart, "My visits"],
      me && ["/dashboard/health", HeartPulse, "My health and doctors"],
      ["/dashboard/documents", FolderHeart, me ? "My papers" : "Papers and prescriptions"],
      ["/dashboard/doctor", FileText, "Summary for the doctor"],
    ]],
    [me ? "Me and my family" : `${name} and the family`, [
      ["/dashboard/details", IdCard, me ? "My card, address and consents" : "Member card, address and consents"],
      ["/dashboard/family", Users, "Family circle and to-do list"],
      pays && ["/dashboard/members/new", UserPlus, "Add another member"],
    ]],
    ["Money", [
      pays && ["/dashboard/plan", CreditCard, "Plan and payments"],
      pays && ["/dashboard/spending", ReceiptText, "Spending to pay back"],
    ]],
    ["Extras", [
      on.yaadein && [me ? `${home}#yaadein` : "/dashboard/yaadein", Mic, "Yaadein voice postcards"],
      on.gazette && ["/dashboard/gazette", Newspaper, "Sunday Fridge Gazette"],
      on.clubs && ["/dashboard/community", PartyPopper, "Clubs and meetups"],
      on.scam_shield && [me ? `${home}#scam` : "/dashboard/scam-shield", ShieldAlert, "Check a suspicious call"],
      on.benefits && ["/dashboard/benefits", Landmark, "Government help"],
      on.whatsapp && ["/dashboard/whatsapp", MessageCircle, "WhatsApp"],
    ]],
    ["Help", [
      ["/dashboard/care", HandHeart, "My care manager"],
      ["/help", LifeBuoy, "Help and complaints"],
      ["/account", UserRound, "My account and sign out"],
    ]],
  ];
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-28">
      <PageHead title="More"><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /></PageHead>
      <div className="space-y-6">
        {groups.map(([title, rows]) => { const list = rows.filter((r) => !!r); return list.length > 0 && (
          <section key={title}><h2 className="mb-2 text-lg font-semibold">{title}</h2>
            <ul className="card divide-y divide-line overflow-hidden">{list.map(([href, Icon, label]) => <li key={href}><Link href={href} className="flex min-h-[max(var(--tap),3.5rem)] items-center gap-4 px-5 py-2 font-semibold hover:bg-sage"><Icon size={24} className="shrink-0 text-teal" aria-hidden /><span className="flex-1">{label}</span><ChevronRight size={20} className="shrink-0" aria-hidden /></Link></li>)}</ul>
          </section>); })}
        <section className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Text size</h2><TextSize /></section>
        {!me && <section className="card p-5"><h2 className="mb-1 text-lg font-semibold">Is {name} in danger?</h2><p className="mb-3">Call 112 first. This also alerts the {BRAND} desk with {name}&rsquo;s address.</p><SosButton parentId={parent.id} contactName={parent.emergencyContactName} contactPhone={parent.emergencyContactPhone} className="btn btn-sos w-full"><Siren size={22} aria-hidden /> Emergency SOS for {name}</SosButton></section>}
      </div>
    </div>
  );
}
