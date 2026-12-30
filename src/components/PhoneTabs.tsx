"use client";
import Link from "next/link";
import { CalendarHeart, HeartPulse, House, IndianRupee, LayoutGrid, LifeBuoy, UserRound, type LucideIcon } from "lucide-react";
import type { Role } from "@prisma/client";

const ICON: Record<string, LucideIcon> = {
  "/dashboard": House, "/dashboard/visits": CalendarHeart, "/dashboard/health": HeartPulse, "/dashboard/more": LayoutGrid,
  "/companion": CalendarHeart, "/companion/earnings": IndianRupee, "/companion/profile": UserRound, "/help": LifeBuoy,
};
const SHORT: Record<string, string> = { "/companion/profile": "Profile" };
/** Who gets app-style tabs at the bottom of a phone. A member has the Home and Emergency buttons there instead. */
export const hasTabs = (role?: Role) => role === "PAYER" || role === "COMPANION";

export const PhoneTabs = ({ nav, active }: { nav: [string, string][]; active: (href: string) => boolean }) => (
  <nav aria-label="Tabs" className="phone-tabs no-print fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-white px-1 pb-[var(--safe-bottom)] md:hidden">
    {nav.map(([href, label]) => {
      const Icon = ICON[href], on = active(href);
      return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[13px] font-semibold ${on ? "text-ink" : "text-muted"}`}><span className={`flex h-7 w-13 items-center justify-center rounded-full ${on ? "bg-marigold text-ink" : ""}`}><Icon size={21} aria-hidden /></span>{SHORT[href] ?? label}</Link>;
    })}
  </nav>
);
