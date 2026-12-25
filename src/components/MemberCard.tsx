import type { ParentProfile } from "@prisma/client";
import { BadgeCheck } from "lucide-react";
import { BRAND, CITIES } from "@/lib/catalog";

type CardData = Pick<ParentProfile, "fullName" | "memberCardNumber" | "bloodGroup" | "allergies" | "preferredHospital" | "emergencyContactName" | "emergencyContactPhone" | "city" | "is50PlusVerified">;

/** The signature object of the product: a club card first, an emergency card second. */
export function MemberCard({ p, qr }: { p: CardData; qr: string }) {
  return (
    <div className="print-card overflow-hidden rounded-[18px] bg-teal-deep text-white">
      <div className="flex items-start justify-between gap-4 p-5 pb-4">
        <div className="min-w-0">
          <p className="display text-2xl">{BRAND}</p>
          <p className="mt-6 text-sm text-white/85">Member</p>
          <p className="display text-3xl leading-tight">{p.fullName}</p>
          <p className="mt-1 font-mono text-sm">{p.memberCardNumber}</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-white/90">
            {p.is50PlusVerified ? <><BadgeCheck size={16} aria-hidden /> 50+ verified</> : "50+ check pending"} · {CITIES[p.city].label.split(" (")[0]}
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="QR code with blood group, allergies and emergency contact" className="size-28 shrink-0 rounded-lg bg-white p-1" />
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 bg-white/10 p-5 text-sm">
        {[
          ["Blood group", p.bloodGroup ?? "Not recorded"],
          ["Allergies", p.allergies ?? "Not recorded"],
          ["Hospital", p.preferredHospital ?? "Not chosen"],
          ["In an emergency", `${p.emergencyContactName ?? "Not recorded"} ${p.emergencyContactPhone ?? ""}`],
        ].map(([k, v]) => (
          <div key={k}><dt className="text-white/80">{k}</dt><dd className="font-semibold">{v}</dd></div>
        ))}
      </dl>
    </div>
  );
}
