import type { Metadata } from "next";
import { ActionButton } from "@/components/ActionButton";
import { AssignForm } from "@/components/AdminBits";
import { LiveRefresh } from "@/components/LiveRefresh";
import { RegionFilter } from "@/components/RegionFilter";
import { CancelVisit } from "@/components/VisitChange";
import { Empty, PageHead, StatusTag } from "@/components/bits";
import { amountDue } from "@/lib/booking-rules";
import { staffPage } from "@/lib/staff";
import { CITIES, PAYMENT_LABEL, service } from "@/lib/catalog";
import { db } from "@/lib/db";
import { TIERS } from "@/lib/dispatch-rules";
import { fmtDateTime, fmtTime, money } from "@/lib/format";
import { rankCompanions } from "@/lib/match";
import { ratingText } from "@/lib/review-rules";
import { readRegion, regionCities } from "@/lib/region";

export const metadata: Metadata = { title: "Dispatch" };

export default async function Page({ searchParams }: { searchParams: Promise<{ region?: string }> }) {
  await staffPage("CUSTOMERS");
  const region = readRegion((await searchParams).region);
  const [refunds, bookings, companions, prefs] = await Promise.all([
    db.booking.findMany({ where: { paymentStatus: "REFUND_DUE", refundAmount: { gt: 0 }, parent: { city: { in: regionCities(region) } } }, include: { parent: true, payer: true }, orderBy: { createdAt: "asc" } }),
    db.booking.findMany({ where: { parent: { city: { in: regionCities(region) } }, status: { in: ["PENDING", "ASSIGNED", "EN_ROUTE", "IN_PROGRESS", "COMPLETED"] } }, include: { parent: true, companion: { include: { user: true } }, offers: { include: { companion: { include: { user: true } } }, orderBy: { createdAt: "asc" } } }, orderBy: { scheduledAt: "asc" } }),
    db.companionProfile.findMany({ where: { isActive: true, aadhaarVerified: true, policeVerified: true }, include: { user: true } }),
    db.companionPreference.findMany({ where: { preference: { not: "NEUTRAL" } } }),
  ]);
  const options = (b: (typeof bookings)[number]) =>
    rankCompanions(b.parent, companions, prefs.filter((p) => p.parentId === b.parentId), b.serviceType)
      .map(({ c, shared, favourite }) => ({ id: c.id, label: `${c.takingJobs ? "" : "Not taking jobs: "}${c.penaltyFlags ? `${c.penaltyFlags} missed: ` : ""}${favourite ? "♥ Favourite: " : ""}${c.user.name}, ${CITIES[c.city].label.split(" (")[0]}, ${shared.length ? shared.join("/") : "no shared language"}, ${ratingText(c)}, ${TIERS[c.tier].name.toLowerCase()}` }));
  const p1 = (b: (typeof bookings)[number]) => (b.backupDueAt && b.status === "PENDING") || (b.escalatedAt && b.status === "IN_PROGRESS") || !!b.refusedAt;
  bookings.sort((a, b) => Number(p1(b)) - Number(p1(a)));
  const avoid = (parentId: string) => prefs.filter((p) => p.parentId === parentId && p.preference === "DO_NOT_MATCH").map((p) => companions.find((c) => c.id === p.companionId)?.user.name).filter(Boolean);
  const pending = bookings.filter((b) => b.status === "PENDING"), rest = bookings.filter((b) => b.status !== "PENDING");
  const row = (b: (typeof bookings)[number]) => (
    <li key={b.id} className="card grid gap-4 p-4 md:grid-cols-[1fr_22rem]">
      <div><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{b.parent.fullName}, {b.parent.age}</p><StatusTag status={b.status} />{b.escalatedAt && b.status === "IN_PROGRESS" && <span className="tag tag-red">P1: medical emergency</span>}{b.backupDueAt && b.status === "PENDING" && <span className="tag tag-red">P1: replace by {fmtTime(b.backupDueAt)}</span>}{b.refusedAt && b.status === "EN_ROUTE" && <span className="tag tag-red">Turned away at the door</span>}{b.overtimeStatus === "REQUESTED" && <span className="tag tag-clay">Asking for 1 more hour</span>}{b.bookedViaAgent && <span className="tag">Booked by AI helper</span>}</div><p>{service(b.serviceType).name}, {b.hospitalOrLocation}</p><p>{fmtDateTime(b.scheduledAt)}, about {b.durationMin / 60} hr. Needs: {TIERS[service(b.serviceType).tier].name.toLowerCase()}</p><p className="text-sm text-muted">{CITIES[b.parent.city].label}. Speaks {b.parent.languages}. <span className={amountDue(b) > 0 ? "font-semibold text-clay-deep" : ""}>{PAYMENT_LABEL[b.paymentStatus]}</span></p>{b.specialNotes && <p className="mt-1 text-sm">{b.specialNotes}</p>}</div>
      <div className="space-y-2">{b.status === "PENDING" && b.offers.length > 0 && <p className="text-sm">{b.offers.map((o) => `${o.companion.user.name} ${o.status === "OPEN" ? `is being asked, until ${fmtTime(o.expiresAt)}` : o.status === "DECLINED" ? "said no" : o.status === "EXPIRED" ? "did not answer" : "was asked before"}`).join(". ")}.</p>}{b.status === "PENDING" && !b.offers.some((o) => o.status === "OPEN") && <p className="text-sm font-semibold text-clay-deep">Nobody is being asked right now. Please choose someone.</p>}{avoid(b.parentId).length > 0 && <p className="text-sm font-semibold text-clay-deep">Left out at the family&rsquo;s request: {avoid(b.parentId).join(", ")}</p>}{["PENDING", "ASSIGNED"].includes(b.status) ? <><AssignForm key={b.companionId ?? "none"} bookingId={b.id} options={options(b)} current={b.companionId} /><div className="flex flex-wrap gap-4"><CancelVisit id={b.id} className="link cursor-pointer text-sm" />{b.companionId && <CancelVisit id={b.id} reason="COMPANION_NO_SHOW" label="Companion did not come" title="Send someone else?" confirm="Send someone else" className="link cursor-pointer text-sm" />}</div></> : <p><span className="text-muted">With</span> <strong>{b.companion?.user.name}</strong>{b.status === "COMPLETED" && <span className="block text-sm text-muted">Waiting for their report</span>}{b.status === "EN_ROUTE" && <span className="mt-1 flex flex-wrap gap-4"><CancelVisit id={b.id} className="link cursor-pointer text-sm" /><CancelVisit id={b.id} reason="COMPANION_NO_SHOW" label="Companion did not come" title="Send someone else?" confirm="Send someone else" className="link cursor-pointer text-sm" /></span>}</p>}</div>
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
      {refunds.length > 0 && <><h2 className="mb-3 mt-8 font-semibold text-muted">Refunds to send ({refunds.length})</h2><p className="mb-3 text-sm text-muted">Send each one from your payment provider first, then tick it off here.</p><ul className="card divide-y divide-line">{refunds.map((b) => <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><span><strong className="font-mono">{money(b.refundAmount, b.currency)}</strong> to {b.payer.name}<span className="block text-sm text-muted">{service(b.serviceType).name}, {b.parent.fullName}, {fmtDateTime(b.scheduledAt)}</span></span><ActionButton url={`/api/admin/refunds/${b.id}`} confirm={`Has ${money(b.refundAmount, b.currency)} been sent?`}>Mark as sent</ActionButton></li>)}</ul></>}
    </>
  );
}
