import type { Metadata } from "next";
import { BookingWizard } from "@/components/BookingWizard";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { PageHead } from "@/components/bits";
import { activePlan } from "@/lib/bookings";
import { REGIONS, regionOf } from "@/lib/catalog";
import { db } from "@/lib/db";
import { firstName, istClock, istDate } from "@/lib/format";
import { canPayOnline } from "@/lib/payments";
import { withParent } from "@/lib/member";
import { MemberBooking } from "@/components/MemberBooking";
import { servicesFor } from "@/lib/switches";
import { isMember } from "@/lib/view";

export const metadata: Metadata = { title: "Book a visit" };

export default async function Page({ searchParams }: { searchParams: Promise<{ request?: string }> }) {
  const { user, parents, parent } = await withParent();
  const [sub, payer, doctors] = await Promise.all([activePlan(parent.payerId), db.user.findUniqueOrThrow({ where: { id: parent.payerId } }), db.memberDoctor.findMany({ where: { parentId: parent.id }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, clinic: true, speciality: true } })]);
  const member = isMember(user, parent), { request } = await searchParams;
  const [services, ask] = await Promise.all([servicesFor(parent.city), !member && request ? db.visitRequest.findFirst({ where: { id: request, parentId: parent.id, answer: null, scheduledAt: { gt: new Date() } } }) : null]);
  const wizard = {
    parentId: parent.id, parentName: firstName(parent.fullName), doctors, hospitals: REGIONS[regionOf(parent.city)].hospitals, preferred: parent.preferredHospital, currency: payer.currency, credits: sub?.creditsRemaining ?? 0, hasPlan: !!sub, online: canPayOnline(payer.currency), goodwill: payer.goodwillCredit, services: services.map((s) => s.type),
    ask: ask ? { id: ask.id, serviceType: ask.serviceType, date: istDate(ask.scheduledAt), time: istClock(ask.scheduledAt).toISOString().slice(11, 16), place: ask.place, notes: ask.notes } : undefined,
  };
  return (
    <div className={`mx-auto max-w-6xl px-4 ${member ? "py-5" : "py-8 pb-28"}`}>
      {member ? <h1 className="mb-3 text-[24px] font-bold text-teal">Book a helper</h1> : <PageHead title="Book a visit" sub={`For ${parent.fullName}`}><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /></PageHead>}
      {member ? <MemberBooking key={parent.id} {...wizard} pays={user.role === "PAYER"} family={user.role === "PAYER" ? null : firstName(payer.name)} /> : <BookingWizard key={`${parent.id}${ask?.id ?? ""}`} {...wizard} />}
    </div>
  );
}
