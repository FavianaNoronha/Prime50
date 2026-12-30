"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, UserRound } from "lucide-react";
import type { Role } from "@prisma/client";
import { BRAND } from "@/lib/catalog";
import { isOwner, mayOpen, type Area } from "@/lib/staff-rules";
import { PhoneTabs, hasTabs } from "./PhoneTabs";
import { TextSize, type Mode } from "./UiMode";

const NAV: Partial<Record<Role, [string, string][]>> = {
  PAYER: [["/dashboard", "Home"], ["/dashboard/visits", "Visits"], ["/dashboard/health", "Health"], ["/dashboard/more", "More"]],
  COMPANION: [["/companion", "My visits"], ["/companion/earnings", "Earnings"], ["/companion/profile", "Profile and reviews"], ["/help", "Help"]],
  ADMIN: [["/admin", "Overview"], ["/admin/dispatch", "Dispatch"], ["/admin/alerts", "Alerts"], ["/admin/cases", "Cases"], ["/admin/quality", "Quality"], ["/admin/care", "Care"], ["/admin/messages", "Messages"], ["/admin/clubs", "Clubs"], ["/admin/areas", "Areas"], ["/admin/companions", "Companions"], ["/admin/hospital-intake", "Hospital intake"], ["/admin/payouts", "Payouts"], ["/admin/corporate", "Corporate"], ["/admin/features", "Features"], ["/admin/team", "Team access"]],
  HOSPITAL_DESK: [["/admin/hospital-intake", "Hospital intake"]],
  HR_ADMIN: [["/admin/corporate", "Corporate"]],
};
/** The menu shows only what this member of staff may open. The pages check again. */
const AREA: Record<string, Area[]> = { "/admin": [], "/admin/team": [], "/admin/features": [], "/admin/companions": ["HELPERS"], "/admin/payouts": ["MONEY"], "/admin/corporate": ["MONEY"], "/admin/cases": ["CUSTOMERS", "HELPERS"], "/admin/messages": ["CUSTOMERS", "HELPERS"] };
const shows = (u: { role: Role; staffAreas: string | null }, h: string) => (h === "/admin/team" || h === "/admin/features" ? isOwner(u) : h === "/admin" || (AREA[h] ?? ["CUSTOMERS" as const]).some((a) => mayOpen(u, a)));
/** A relative looking in on someone else's member does not need the pages of their own account. */
const SHARED: [string, string][] = [["/dashboard", "Home"], ["/dashboard/members/new", "Add my own parent"]];

/** What visitors see before they sign in. */
const PUBLIC: [string, string][] = [["/", "Home"], ["/careers", "Careers"], ["/contact", "Contact us"]];

export const homeHref: Record<Role, string> = { PAYER: "/dashboard", PARENT: "/parent", COMPANION: "/companion", ADMIN: "/admin", HOSPITAL_DESK: "/admin/hospital-intake", HR_ADMIN: "/admin/corporate" };

/** Every other family page is one step away, under one of the four tabs. */
const VISITS = ["/dashboard/visits", "/dashboard/book", "/dashboard/map"], HEALTH = ["/dashboard/health", "/dashboard/documents", "/dashboard/doctor"];
const inTab = (tab: string, path: string) => {
  const at = path === "/dashboard" ? "/dashboard" : VISITS.some((p) => path.startsWith(p)) ? "/dashboard/visits" : HEALTH.some((p) => path.startsWith(p)) ? "/dashboard/health" : "/dashboard/more";
  return tab === at;
};

export function TopBar({ user, initialMode, member }: { member: boolean; user: { name: string; role: Role; staffAreas: string | null } | null; initialMode: Mode }) {
  const path = usePathname();
  const nav = user ? (path.startsWith("/dashboard/shared") ? SHARED : (NAV[user.role] ?? []).filter(([h]) => user.role !== "ADMIN" || shows(user, h))) : PUBLIC;
  const family = user?.role === "PAYER" && !path.startsWith("/dashboard/shared");
  const active = (href: string) => (family ? inTab(href, path) : ["/", "/dashboard", "/admin", "/companion"].includes(href) ? path === href : path.startsWith(href));
  const tabs = !!user && !member && hasTabs(user.role) && ["/dashboard", "/companion", "/help", "/account"].some((p) => path.startsWith(p)) && !path.startsWith("/dashboard/shared");
  return (<>
    <header className="sticky top-0 z-40 border-b border-line bg-white pt-[var(--safe-top)]">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2 max-[430px]:gap-2 max-[430px]:px-3">
        <Link href={user ? homeHref[user.role] : "/"} className="display text-[1.55rem] leading-none sm:text-[1.9rem] text-teal">{BRAND}</Link>
        <div className="ml-auto flex items-center gap-2">
          {!user && <TextSize initial={initialMode} />}
          {user && !member && <Link href="/account" aria-label="My account" title="My account" className="btn btn-quiet !px-3"><UserRound size={18} aria-hidden /></Link>}
          {member ? null : user ? (
            <button
              type="button" aria-label={`Sign out ${user.name}`} title="Sign out"
              className="btn btn-quiet !px-3"
              onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); location.assign("/"); }}
            >
              <LogOut size={18} aria-hidden />
            </button>
          ) : (
            <Link href="/login" className="btn btn-quiet whitespace-nowrap max-[430px]:!px-3 max-[430px]:!text-base">Sign in</Link>
          )}
        </div>
      </div>
      {!member && nav.length > 1 && (!user || path !== "/") && (
        <nav aria-label="Main" className={`mx-auto ${tabs ? "hidden md:flex" : "flex"} max-w-6xl gap-1 overflow-x-auto px-3 [scrollbar-width:none]`}>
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
    {tabs && <PhoneTabs nav={nav} active={active} />}
  </>  );
}
