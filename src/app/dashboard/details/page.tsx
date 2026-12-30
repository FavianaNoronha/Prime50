import type { Metadata } from "next";
import { CardActions } from "@/components/PrintButton";
import { Consent } from "@/components/Consent";
import { HomePinCard } from "@/components/HomePin";
import { LocationConsent } from "@/components/LocationConsent";
import { MemberCard } from "@/components/MemberCard";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { PageHead } from "@/components/bits";
import { firstName, fmtDate } from "@/lib/format";
import { withParent } from "@/lib/member";
import { cardQr } from "@/lib/qr";
import { pointOf } from "@/lib/zones";

export const metadata: Metadata = { title: "Card and consents" };

/** Things that are set once and then left alone. */
export default async function Page() {
  const { parents, parent } = await withParent();
  const qr = await cardQr(parent), name = firstName(parent.fullName);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-28">
      <PageHead title="Card and consents" sub={`${parent.fullName}. Speaks ${parent.languages}.`}><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /></PageHead>
      <div className="space-y-6">
        <section aria-label="Member card"><MemberCard p={parent} qr={qr} /><CardActions text={`${parent.fullName}, ${parent.memberCardNumber}. Blood group ${parent.bloodGroup ?? "not recorded"}. Allergies: ${parent.allergies ?? "not recorded"}. Emergency: ${parent.emergencyContactName ?? ""} ${parent.emergencyContactPhone ?? ""}`} /></section>
        <Consent parentId={parent.id} name={parent.fullName} signed={parent.emergencyConsentSigned} by={parent.emergencyConsentBy} at={parent.emergencyConsentAt ? fmtDate(parent.emergencyConsentAt) : null} />
        <HomePinCard key={`pin-${parent.id}`} parentId={parent.id} name={name} city={parent.city} at={pointOf(parent)} by={parent.pinnedBy} on={parent.pinnedAt ? fmtDate(parent.pinnedAt) : null} />
        <LocationConsent parentId={parent.id} name={name} by={parent.liveLocationBy} at={parent.liveLocationAt ? fmtDate(parent.liveLocationAt) : null} />
      </div>
    </div>
  );
}
