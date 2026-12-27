import type { Metadata } from "next";
import { BookingWizard } from "@/components/BookingWizard";
import { EasyBar } from "@/components/MemberShell";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { PageHead } from "@/components/bits";
import { activePlan } from "@/lib/bookings";
import { REGIONS, regionOf } from "@/lib/catalog";
import { db } from "@/lib/db";
import { firstName } from "@/lib/format";
import { canPayOnline } from "@/lib/payments";
import { withParent } from "@/lib/member";

export const metadata: Metadata = { title: "Book a visit" };

export default async function Page() {
  const { user, parents, parent } = await withParent();
  const [sub, payer, doctors] = await Promise.all([activePlan(parent.payerId), db.user.findUniqueOrThrow({ where: { id: parent.payerId } }), db.memberDoctor.findMany({ where: { parentId: parent.id }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, clinic: true, speciality: true } })]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-28">
      <EasyBar user={user} parent={parent} />
      <PageHead title="Book a visit" sub={`For ${parent.fullName}`}><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /></PageHead>
      <BookingWizard key={parent.id} parentId={parent.id} parentName={firstName(parent.fullName)} doctors={doctors} hospitals={REGIONS[regionOf(parent.city)].hospitals} preferred={parent.preferredHospital} currency={payer.currency} credits={sub?.creditsRemaining ?? 0} hasPlan={!!sub} online={canPayOnline(payer.currency)} goodwill={payer.goodwillCredit} />
    </div>
  );
}
