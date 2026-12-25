import type { Metadata } from "next";
import { ActionButton } from "@/components/ActionButton";
import { AssignForm } from "@/components/AdminBits";
import { LiveRefresh } from "@/components/LiveRefresh";
import { RegionFilter } from "@/components/RegionFilter";
import { Empty, PageHead, StatusTag } from "@/components/bits";
import { requirePage } from "@/lib/auth";
import { CITIES, PAYMENT_LABEL, service } from "@/lib/catalog";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { rankCompanions } from "@/lib/match";
import { ratingText } from "@/lib/review-rules";
import { readRegion, regionCities } from "@/lib/region";

export const metadata: Metadata = { title: "Dispatch" };

export default async function Page({ searchParams }: { searchParams: Promise<{ region?: string }> }) {
  await requirePage("ADMIN");
  const region = readRegion((await searchParams).region);
  const [bookings, companions, prefs] = await Promise.all([
    db.booking.findMany({ where: { parent: { city: { in: regionCities(region) } }, status: { in: ["PENDING", "ASSIGNED", "EN_ROUTE", "IN_PROGRESS", "COMPLETED"] } }, include: { parent: true, companion: { include: { user: true } } }, orderBy: { scheduledAt: "asc" } }),
    db.companionProfile.findMany({ where: { isActive: true, aadhaarVerified: true, policeVerified: true }, include: { user: true } }),
    db.companionPreference.findMany({ where: { preference: { not: "NEUTRAL" } } }),
  ]);
  const options = (b: (typeof bookings)[number]) =>
    rankCompanions(b.parent, companions, prefs.filter((p) => p.parentId === b.parentId))
      .map(({ c, shared, favourite }) => ({ id: c.id, label: `${favourite ? "♥ Favourite: " : ""}${c.user.name}, ${CITIES[c.city].label.split(" (")[0]}, ${shared.length ? shared.join("/") : "no shared language"}, ${ratingText(c)}` }));
  const avoid = (parentId: string) => prefs.filter((p) => p.parentId === parentId && p.preference === "DO_NOT_MATCH").map((p) => companions.find((c) => c.id === p.companionId)?.user.name).filter(Boolean);
  const pending = bookings.filter((b) => b.status === "PENDING"), rest = bookings.filter((b) => b.status !== "PENDING");
  const row = (b: (typeof bookings)[number]) => (
    <li key={b.id} className="card grid gap-4 p-4 md:grid-cols-[1fr_22rem]">
      <div><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{b.parent.fullName}, {b.parent.age}</p><StatusTag status={b.status} />{b.bookedViaAgent && <span className="tag">Booked by AI helper</span>}</div><p>{service(b.serviceType).name}, {b.hospitalOrLocation}</p><p>{fmtDateTime(b.scheduledAt)}</p><p className="text-sm text-muted">{CITIES[b.parent.city].label}. Speaks {b.parent.languages}. <span className={["UNPAID", "PAY_LATER"].includes(b.paymentStatus) ? "font-semibold text-clay-deep" : ""}>{PAYMENT_LABEL[b.paymentStatus]}</span></p>{b.specialNotes && <p className="mt-1 text-sm">{b.specialNotes}</p>}</div>
      <div className="space-y-2">{avoid(b.parentId).length > 0 && <p className="text-sm font-semibold text-clay-deep">Left out at the family&rsquo;s request: {avoid(b.parentId).join(", ")}</p>}{["PENDING", "ASSIGNED"].includes(b.status) ? <><AssignForm key={b.companionId ?? "none"} bookingId={b.id} options={options(b)} current={b.companionId} /><ActionButton url={`/api/bookings/${b.id}/status`} data={{ status: "CANCELLED" }} confirm="Cancel this visit?" className="link cursor-pointer text-sm">Cancel visit</ActionButton></> : <p><span className="text-muted">With</span> <strong>{b.companion?.user.name}</strong>{b.status === "COMPLETED" && <span className="block text-sm text-muted">Waiting for their report</span>}</p>}</div>
    </li>
  );
  return (
    <>
      <LiveRefresh />
      <PageHead title="Dispatch"><RegionFilter base="/admin/dispatch" current={region} /></PageHead>
      <h2 className="mb-3 font-semibold text-muted">Needs a companion ({pending.length})</h2>
      {pending.length ? <ul className="space-y-3">{pending.map(row)}</ul> : <Empty>Every booking has a companion.</Empty>}
      <h2 className="mb-3 mt-8 font-semibold text-muted">Assigned and running ({rest.length})</h2>
      {rest.length ? <ul className="space-y-3">{rest.map(row)}</ul> : <Empty>No visits are running.</Empty>}
    </>
  );
}
