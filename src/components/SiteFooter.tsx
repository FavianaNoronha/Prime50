"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BRAND, DEMO_MODE } from "@/lib/catalog";
import { HASHTAG, SITE } from "@/lib/site";

const LINKS = [["/contact", "Contact us"], ["/careers", "Careers"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/delete-account", "Delete my account"]] as const;
const INSIDE = ["/dashboard", "/parent", "/companion", "/admin", "/help"];

/** On the public pages only. Inside the app these links live on the My account page. */
export function SiteFooter() {
  const path = usePathname();
  if (INSIDE.some((p) => path === p || path.startsWith(`${p}/`))) return null;
  return (
    <footer className="no-print site-footer bg-teal-deep text-white">
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 text-sm">
        <nav aria-label="More" className="flex flex-wrap gap-x-6 gap-y-1 text-base">{LINKS.map(([href, label]) => <Link key={href} href={href} className="link inline-flex min-h-11 items-center">{label}</Link>)}</nav>
        <p className="only-family text-base font-semibold">For families looking for {HASHTAG} in Hyderabad, and soon in Mangalore and North Goa.</p>
        {(SITE.email || SITE.phone) && <p>{SITE.email && <a className="link" href={`mailto:${SITE.email}`}>{SITE.email}</a>}{SITE.email && SITE.phone && ", "}{SITE.phone && <a className="link" href={`tel:${SITE.phone.replace(/\s/g, "")}`}>{SITE.phone}</a>}</p>}
        <p>{BRAND} is a concierge service, not a hospital or an ambulance. In a medical emergency call <a className="link" href="tel:112">112</a>. For cyber fraud call <a className="link" href="tel:1930">1930</a>.</p>
        {DEMO_MODE && <p>This is a demonstration. Families, companions and records are invented.</p>}
      </div>
    </footer>
  );
}
