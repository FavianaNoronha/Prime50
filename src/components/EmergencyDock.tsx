"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Siren } from "lucide-react";
import { SosButton } from "./Sos";

/** Always in the same place, on every page a member can open. Only a member's own screens have it. */
export function EmergencyDock({ parentId, contactName, contactPhone, home }: { parentId: string; contactName: string | null; contactPhone: string | null; home: string }) {
  const path = usePathname();
  return (
    <nav aria-label="Home and emergency" className="dock no-print fixed inset-x-0 bottom-0 z-30 border-t-2 border-ink bg-white px-3 pb-[calc(0.6rem+var(--safe-bottom))] pt-2.5">
      <div className="mx-auto flex max-w-2xl gap-3">
        {path !== home && <Link href={home} className="btn btn-quiet min-h-[64px] !px-3 !text-[19px]"><House size={26} aria-hidden /> Home</Link>}
        <SosButton own parentId={parentId} contactName={contactName} contactPhone={contactPhone} className="btn btn-sos min-h-[64px] flex-1 whitespace-nowrap !px-2 !text-[21px]"><Siren size={30} className="shrink-0" aria-hidden /> Emergency SOS</SosButton>
      </div>
    </nav>
  );
}
