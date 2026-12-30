import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import "./globals.css";
import { BRAND, DEMO_MODE } from "@/lib/catalog";
import { HASHTAG } from "@/lib/site";
import { getUser } from "@/lib/auth";
import { TopBar } from "@/components/TopBar";
import { DemoBar } from "@/components/DemoBar";
import { ClickSound } from "@/components/ClickSound";
import { Outbox } from "@/components/Outbox";
import { GuideWidget } from "@/components/GuideWidget";
import { SiteFooter } from "@/components/SiteFooter";
import { NativeLinks } from "@/components/NativeApp";
import { PwaRegister } from "@/components/PwaRegister";
import { EmergencyDock } from "@/components/EmergencyDock";
import { isOn } from "@/lib/switches";
import { viewFor } from "@/lib/view";

export const metadata: Metadata = {
  title: { default: `${BRAND}: if you're 50+, you're eligible`, template: `%s · ${BRAND}` },
  description: "A health and life concierge club for people over 50 in Hyderabad, with Mangalore and North Goa next, and for the families who love them from a distance.",
  keywords: ["Elderlycare", "elderly care", "care for parents", "doctor visit companion", "Goa", "Mangalore", "Udupi", "Hyderabad"],
  openGraph: { type: "website", siteName: BRAND, title: `${BRAND}: help for your parents, wherever you live`, description: `Hospital visits, errands and daily check-ins for parents over 50 in Hyderabad, with Mangalore and North Goa next. ${HASHTAG}` },
  applicationName: BRAND,
  appleWebApp: { capable: true, title: BRAND },
};
export const viewport: Viewport = { themeColor: "#0F6A5E", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getUser();
  const view = await viewFor(user);
  const mode = (await cookies()).get("p50_mode")?.value === "senior" ? "senior" : "family";
  const on = await isOn("radio");
  return (
    <html lang="en-IN" data-ui-mode={mode} data-view={view.member || (!user && mode === "senior") ? "member" : "family"} data-signed-in={user ? "" : undefined} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="btn btn-primary fixed -top-24 left-3 z-[60] focus:top-3">Skip to content</a>
        {DEMO_MODE && <DemoBar currentEmail={user?.email ?? null} />}
        <TopBar user={user && { name: user.name, role: user.role, staffAreas: user.staffAreas }} initialMode={mode} member={view.member} />
        <Outbox />
        <main id="main" className="flex-1">{children}</main>
        <SiteFooter />
        {view.sos && <EmergencyDock key={view.sos.parentId} {...view.sos} home={user!.role === "PARENT" ? "/parent" : "/dashboard"} />}
        <GuideWidget role={user?.role ?? null} />
        <NativeLinks />
        <PwaRegister />
        {on && <ClickSound />}
      </body>
    </html>
  );
}
