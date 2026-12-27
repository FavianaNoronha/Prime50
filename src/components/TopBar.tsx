"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, UserRound } from "lucide-react";
import type { Role } from "@prisma/client";
import { BRAND } from "@/lib/catalog";
import { isOwner, mayOpen, type Area } from "@/lib/staff-rules";
import { PhoneTabs, hasTabs } from "./PhoneTabs";
import { UiModeToggle, type Mode } from "./UiMode";

const NAV: Partial<Record<Role, [string, string][]>> = {
  PAYER: [["/dashboard", "Home"], ["/dashboard/book", "Book"], ["/dashboard/visits", "Visits"], ["/dashboard/map", "Map"], ["/dashboard/health", "Health vault"], ["/dashboard/documents", "Documents"], ["/dashboard/family", "Family"], ["/dashboard/care", "Care manager"], ["/dashboard/whatsapp", "WhatsApp"], ["/dashboard/yaadein", "Yaadein"], ["/dashboard/gazette", "Gazette"], ["/dashboard/community", "Club"], ["/dashboard/scam-shield", "Scam Shield"], ["/dashboard/spending", "Spending"], ["/dashboard/benefits", "Benefits"], ["/dashboard/plan", "Plan"], ["/help", "Help"]],
  COMPANION: [["/companion", "My visits"], ["/companion/earnings", "Earnings"], ["/companion/profile", "Profile and reviews"], ["/help", "Help"]],
  ADMIN: [["/admin", "Overview"], ["/admin/dispatch", "Dispatch"], ["/admin/alerts", "Alerts"], ["/admin/cases", "Cases"], ["/admin/quality", "Quality"], ["/admin/care", "Care"], ["/admin/messages", "Messages"], ["/admin/clubs", "Clubs"], ["/admin/areas", "Areas"], ["/admin/companions", "Companions"], ["/admin/hospital-intake", "Hospital intake"], ["/admin/payouts", "Payouts"], ["/admin/corporate", "Corporate"], ["/admin/team", "Team access"]],
  HOSPITAL_DESK: [["/admin/hospital-intake", "Hospital intake"]],
  HR_ADMIN: [["/admin/corporate", "Corporate"]],
};
NAV.PARENT = NAV.PAYER;
/** The menu shows only what this member of staff may open. The pages check again. */
const AREA: Record<string, Area[]> = { "/admin": [], "/admin/team": [], "/admin/companions": ["HELPERS"], "/admin/payouts": ["MONEY"], "/admin/corporate": ["MONEY"], "/admin/cases": ["CUSTOMERS", "HELPERS"], "/admin/messages": ["CUSTOMERS", "HELPERS"] };
const shows = (u: { role: Role; staffAreas: string | null }, h: string) => (h === "/admin/team" ? isOwner(u) : h === "/admin" || (AREA[h] ?? ["CUSTOMERS" as const]).some((a) => mayOpen(u, a)));
/** A relative looking in on someone else's member does not need the pages of their own account. */
const SHARED: [string, string][] = [["/dashboard", "Home"], ["/dashboard/members/new", "Add my own parent"]];

/** What visitors see before they sign in. */
const PUBLIC: [string, string][] = [["/", "Home"], ["/careers", "Careers"], ["/contact", "Contact us"]];

export const homeHref: Record<Role, string> = { PAYER: "/dashboard", PARENT: "/parent", COMPANION: "/companion", ADMIN: "/admin", HOSPITAL_DESK: "/admin/hospital-intake", HR_ADMIN: "/admin/corporate" };

export function TopBar({ user, initialMode }: { user: { name: string; role: Role; staffAreas: string | null } | null; initialMode: Mode }) {
  const path = usePathname();
  const nav = user ? (path.startsWith("/dashboard/shared") ? SHARED : (NAV[user.role] ?? []).filter(([h]) => user.role !== "ADMIN" || shows(user, h))) : PUBLIC;
  const active = (href: string) => (["/", "/dashboard", "/admin", "/companion"].includes(href) ? path === href : path.startsWith(href));
  const tabs = !!user && hasTabs(user.role) && (path.startsWith("/dashboard") || path.startsWith("/companion") || path.startsWith("/help")) && !path.startsWith("/dashboard/shared");
  return (<>
    <header className="sticky top-0 z-40 border-b border-line bg-white pt-[var(--safe-top)]">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2">
        <Link href={user ? homeHref[user.role] : "/"} className="display text-[1.55rem] leading-none sm:text-[1.9rem] text-teal">{BRAND}</Link>
        <div className="ml-auto flex items-center gap-2">
          <UiModeToggle initial={initialMode} signedIn={!!user} />
          {user && <Link href="/account" aria-label="My account" title="My account" className="only-family btn btn-quiet !px-3"><UserRound size={18} aria-hidden /></Link>}
          {user ? (
            <button
              type="button" aria-label={`Sign out ${user.name}`} title="Sign out"
              className="only-family btn btn-quiet !px-3"
              onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); location.assign("/"); }}
            >
              <LogOut size={18} aria-hidden />
            </button>
          ) : (
            <Link href="/login" className="only-family btn btn-quiet">Sign in</Link>
          )}
        </div>
      </div>
      {nav.length > 1 && (!user || path !== "/") && (
        <nav aria-label="Main" className={`${user ? "only-family " : ""}mx-auto ${tabs ? "hidden md:flex" : "flex"} max-w-6xl gap-1 overflow-x-auto px-3 [scrollbar-width:none]`}>
          {nav.map(([href, label]) => (
            <Link
              key={href} href={href} aria-current={active(href) ? "page" : undefined}
              className={`whitespace-nowrap border-b-2 px-2.5 py-2.5 text-sm font-semibold ${active(href) ? "border-teal text-teal" : "border-transparent text-muted hover:text-ink"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
    </header>
    {tabs && <PhoneTabs role={user.role} nav={nav} active={active} />}
  </>  );
}
