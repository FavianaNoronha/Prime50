import type { Metadata } from "next";
import { ActionButton } from "@/components/ActionButton";
import { AddHospital, ConfirmHospital } from "@/components/AreaAdmin";
import { Empty, PageHead } from "@/components/bits";
import { CITIES } from "@/lib/catalog";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { RECHECK_DAYS, allHospitals, checked } from "@/lib/hospitals";
import { staffPage } from "@/lib/staff";
import { liveTravel } from "@/lib/travel";
import { GROW, PODS, RADIUS_KM, mapLink, pointOf } from "@/lib/zones";

export const metadata: Metadata = { title: "Areas" };
const DAYS = 7, HOURS = 8;
/** The pod being filled now. */
const NOW = PODS.filter((p) => p.open).at(-1)!, NEXT = PODS.find((p) => !p.open), here = { in: NOW.cities };

export default async function Page() {
  await staffPage("CUSTOMERS");
  const since = new Date(Date.now() - DAYS * 86400_000);
  const [hospitals, waits, families, helpers, visits, unpinned] = await Promise.all([
    allHospitals(),
    db.areaWait.findMany({ orderBy: { createdAt: "desc" }, take: 500 }),
    db.user.count({ where: { role: "PAYER", paidParents: { some: { city: here } }, OR: [{ subscriptions: { some: { status: "ACTIVE" } } }, { bookings: { some: { paymentStatus: "PAID", parent: { city: here } } } }] } }),
    db.companionProfile.count({ where: { city: here, isActive: true } }),
    db.booking.aggregate({ _sum: { durationMin: true }, where: { companion: { city: here }, status: { in: ["COMPLETED", "REPORT_SENT"] }, scheduledAt: { gt: since, lt: new Date() } } }),
    db.parentProfile.count({ where: { city: here, lat: null } }),
  ]);
  const busy = helpers ? Math.round((100 * (visits._sum.durationMin ?? 0)) / (helpers * HOURS * 60 * DAYS)) : 0;
  const byCode = [...waits.filter((w) => !w.toldAt).reduce((m, w) => m.set(w.pincode, (m.get(w.pincode) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const ready = families >= GROW.families && busy >= GROW.busyPercent, rung = hospitals.filter((h) => h.isActive && checked(h)).length;
  return (
    <>
      <PageHead title="Areas" sub="One pod at a time. The others collect a waiting list." />
      <ul className="mb-8 grid gap-3 md:grid-cols-3">{PODS.map((p) => <li key={p.key} className="card space-y-2 p-4"><p className="flex items-center justify-between gap-2 font-semibold">{p.wave}. {p.name}<span className={`tag ${p.open ? "tag-teal" : "tag-clay"}`}>{p.open ? "Open" : "Waiting list"}</span></p><p className="text-sm">Within {RADIUS_KM} km of {p.centres.map((c) => c.name).join(", ")}. Pincodes {p.pincodes.join(", ")}.</p><p className="text-sm text-muted">{p.note}</p><p className="text-sm">{waits.filter((w) => !w.toldAt && p.cities.includes(w.city)).length} waiting</p></li>)}</ul>
      <h2 className="mb-3 font-semibold text-muted">When to grow</h2>
      <dl className="card grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">{([["Paying families", `${families} of ${GROW.families}`, `In ${NOW.name}`], ["Helpers’ time in use", `${busy}% of ${GROW.busyPercent}%`, `Last ${DAYS} days, counting ${HOURS} hours a day for each of ${helpers}`], ["Waiting outside", String(waits.filter((w) => !w.toldAt).length), byCode[0] ? `Most from ${byCode[0][0]}` : "Nobody yet"]] as const).map(([k, v, s]) => <div key={k} className="p-4"><dt className="text-sm text-muted">{k}</dt><dd><strong className="display text-3xl">{v}</strong><span className="block text-sm">{s}</span></dd></div>)}</dl>
      <p className="mt-3">{ready ? `Both marks are reached. This is a good time to open ${NEXT?.name ?? "the next area"}.` : "Grow when both marks are reached, so helpers have enough work close together."}{unpinned > 0 && ` ${unpinned} ${unpinned === 1 ? "member" : "members"} in ${NOW.name} joined without a home pin. Please ask the family to add it.`}</p>

      <h2 className="mb-1 mt-8 font-semibold text-muted">Emergency hospitals ({rung} of {hospitals.filter((h) => h.isActive).length} checked)</h2>
      <p className="mb-3 max-w-prose">Ring each emergency desk and save what they say. Only then does its number appear in an SOS. Please ring again after {RECHECK_DAYS} days.{!liveTravel() && " Travel times are rough until Google Maps is connected."}</p>
      <ul className="mb-4 grid gap-3 md:grid-cols-2">{hospitals.map((h) => { const at = pointOf(h), ok = checked(h); return (
        <li key={h.id} className="card space-y-2 p-4"><p className="flex flex-wrap items-center justify-between gap-2 font-semibold">{h.name}<span className={`tag ${!h.isActive ? "" : ok ? "tag-teal" : "tag-clay"}`}>{!h.isActive ? "Off the list" : ok ? `Checked ${fmtDate(h.confirmedAt!)}` : h.confirmedAt ? "Please ring again" : "Not checked"}</span></p>
          <p className="text-sm text-muted">{h.address}. {CITIES[h.city].label}</p>
          {h.confirmedAt ? <p>{h.confirmedBy} spoke to {h.spokeTo}. Emergency desk {h.erPhone}. {h.ambulancePhone ? `Ambulance ${h.ambulancePhone}. ` : ""}{h.hasIcu ? "ICU" : "No ICU"}, {h.hasCathLab ? "cath lab" : "no cath lab"}.</p> : <p>{h.sourceSays}. {h.listedPhone && <>Number on their page: <a className="link" href={`tel:${h.listedPhone.replace(/[^\d+]/g, "")}`}>{h.listedPhone}</a>.</>}</p>}
          <p className="flex flex-wrap gap-4 text-sm"><a className="link" href={h.sourceUrl} target="_blank" rel="noreferrer">Their page</a>{at ? <a className="link" href={mapLink(at)} target="_blank" rel="noreferrer">On the map</a> : <span className="font-semibold text-clay-deep">No position yet, so it is left out of every SOS</span>}<ActionButton url={`/api/admin/hospitals/${h.id}`} data={{ isActive: !h.isActive }} className="link cursor-pointer">{h.isActive ? "Take off the list" : "Put back"}</ActionButton></p>
          {h.isActive && <ConfirmHospital id={h.id} city={h.city} placed={!!at} />}</li>); })}</ul>
      <AddHospital />

      <h2 className="mb-3 mt-8 font-semibold text-muted">Waiting list</h2>
      {waits.length ? <>{byCode.length > 0 && <p className="mb-3">{byCode.slice(0, 8).map(([p, n]) => `${p}: ${n}`).join(", ")}</p>}<ul className="card divide-y divide-line">{waits.slice(0, 100).map((w) => <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><span><strong>{w.pincode}</strong>, {w.phone}<span className="block text-sm text-muted">Asked for {CITIES[w.city].label} on {fmtDate(w.createdAt)}{w.toldAt && `. Told on ${fmtDate(w.toldAt)}`}</span></span><span className="flex gap-4">{!w.toldAt && <ActionButton url={`/api/admin/area-wait/${w.id}`}>We have told them</ActionButton>}<ActionButton url={`/api/admin/area-wait/${w.id}`} method="DELETE" confirm="Remove this number for good?" className="link cursor-pointer">Remove</ActionButton></span></li>)}</ul></> : <Empty>Nobody outside our area has asked yet.</Empty>}
    </>
  );
}
