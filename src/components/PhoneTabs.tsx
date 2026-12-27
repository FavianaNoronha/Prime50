"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { CalendarHeart, CalendarPlus, CreditCard, FileText, HandHeart, HeartPulse, House, IndianRupee, Landmark, LayoutGrid, LifeBuoy, MapPinned, MessageCircle, Newspaper, PartyPopper, Mic, ReceiptText, ShieldAlert, UserRound, Users, X, type LucideIcon } from "lucide-react";
import type { Role } from "@prisma/client";

const ICON: Record<string, LucideIcon> = {
  "/dashboard": House, "/dashboard/book": CalendarPlus, "/dashboard/visits": CalendarHeart, "/dashboard/map": MapPinned, "/dashboard/health": HeartPulse, "/dashboard/documents": FileText, "/dashboard/family": Users, "/dashboard/care": HandHeart, "/dashboard/whatsapp": MessageCircle, "/dashboard/yaadein": Mic, "/dashboard/gazette": Newspaper, "/dashboard/community": PartyPopper, "/dashboard/scam-shield": ShieldAlert, "/dashboard/spending": ReceiptText, "/dashboard/benefits": Landmark, "/dashboard/plan": CreditCard,
  "/companion": CalendarHeart, "/companion/earnings": IndianRupee, "/companion/profile": UserRound, "/help": LifeBuoy,
};
const SHORT: Record<string, string> = { "/dashboard/health": "Health", "/companion/profile": "Profile" };
const MAIN = ["/dashboard", "/dashboard/visits", "/dashboard/book", "/dashboard/health"];
/** Who gets app-style tabs at the bottom of a phone. Everyone else keeps the row under the title bar. */
export const hasTabs = (role?: Role) => role === "PAYER" || role === "PARENT" || role === "COMPANION";

export function PhoneTabs({ role, nav, active }: { role: Role; nav: [string, string][]; active: (href: string) => boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  useEffect(() => { ref.current?.close(); }, [path]);
  const family = role !== "COMPANION";
  const tabs = family ? nav.filter(([h]) => MAIN.includes(h)).sort((a, b) => MAIN.indexOf(a[0]) - MAIN.indexOf(b[0])) : nav;
  const cell = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[13px] font-semibold";
  const more = family && !tabs.some(([h]) => active(h));
  const Pill = ({ icon: Icon, on }: { icon: LucideIcon; on: boolean }) => <span className={`flex h-7 w-13 items-center justify-center rounded-full ${on ? "bg-marigold text-ink" : ""}`}><Icon size={21} aria-hidden /></span>;
  return (
    <>
      <nav aria-label="Tabs" className="phone-tabs only-family no-print fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-white px-1 pb-[var(--safe-bottom)] md:hidden">
        {tabs.map(([href, label]) => <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={`${cell} ${active(href) ? "text-ink" : "text-muted"}`}><Pill icon={ICON[href]} on={active(href)} />{SHORT[href] ?? label}</Link>)}
        {family && <button type="button" className={`${cell} cursor-pointer ${more ? "text-ink" : "text-muted"}`} onClick={() => ref.current?.showModal()}><Pill icon={LayoutGrid} on={more} />More</button>}
      </nav>
      {family && (
        <dialog ref={ref} aria-label="All pages" onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }} className="mx-0 mb-0 mt-auto w-full max-w-none rounded-t-[26px] bg-white p-0 text-ink backdrop:bg-ink/55">
          <div className="p-4 pb-[calc(1.25rem+var(--safe-bottom))]">
            <div className="mb-3 flex items-center justify-between"><h2 className="display text-3xl">All pages</h2><button type="button" className="btn btn-quiet !px-3" aria-label="Close" onClick={() => ref.current?.close()}><X size={20} aria-hidden /></button></div>
            <ul className="grid grid-cols-3 gap-2">{nav.map(([href, label]) => { const Icon = ICON[href]; return <li key={href}><Link href={href} aria-current={active(href) ? "page" : undefined} onClick={() => ref.current?.close()} className={`flex min-h-22 flex-col items-center justify-center gap-1.5 rounded-2xl p-2 text-center text-sm font-semibold ${active(href) ? "bg-marigold" : "bg-sage"}`}><Icon size={24} className="text-teal-deep" aria-hidden />{label}</Link></li>; })}</ul>
          </div>
        </dialog>
      )}
    </>
  );
}
