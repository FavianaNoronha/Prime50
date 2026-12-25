import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { CalendarList } from "@/components/CalendarList";
import { TaskList } from "@/components/FamilyTools";
import { LiveRefresh } from "@/components/LiveRefresh";
import { ReportView } from "@/components/ReportView";
import { SpendingList } from "@/components/Spending";
import { ConnectPhone } from "@/components/WhatsappTools";
import { Empty, PageHead } from "@/components/bits";
import { requirePage } from "@/lib/auth";
import { SLOT_LABEL } from "@/lib/catalog";
import { calendar, circleAccess, sharedWith } from "@/lib/circle";
import { CAN, CAN_KEYS } from "@/lib/circle-rules";
import { db } from "@/lib/db";
import { docName } from "@/lib/doc-rules";
import { firstName, fmtDate, fmtDay, fmtTime, istDate } from "@/lib/format";
import { toMedView } from "@/lib/meds";
import { taskViews } from "@/lib/tasks";

export const metadata: Metadata = { title: "Shared with me" };

/** What an invited relative sees. Each part is read from the database only if it was switched on for them. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("PAYER");
  const access = await circleAccess(user, (await params).id).catch(() => null);
  if (!access || access.owner) notFound();
  const { parent, can } = access, parentId = parent.id;
  const [others, link, tasks, items, meds, vitals, reports, docs, spent, alerts, phone] = await Promise.all([
    sharedWith(user.id), db.familyLink.findUniqueOrThrow({ where: { parentId_userId: { parentId, userId: user.id } } }), taskViews(parentId), calendar(parentId, can, false),
    can.seeHealth ? db.medication.findMany({ where: { parentId, isActive: true }, orderBy: [{ scheduleSlot: "desc" }, { name: "asc" }] }) : [],
    can.seeHealth ? db.vitalLog.findMany({ where: { parentId }, orderBy: { recordedAt: "desc" }, take: 5 }) : [],
    can.seeHealth ? db.visitReport.findMany({ where: { publishedToFamilyAt: { not: null }, booking: { parentId } }, orderBy: { publishedToFamilyAt: "desc" }, take: 3 }) : [],
    can.seeDocuments ? db.emergencyVaultDoc.findMany({ where: { parentId }, orderBy: { updatedAt: "desc" } }) : [],
    can.seeSpending ? db.visitExpense.findMany({ where: { parentId }, orderBy: { createdAt: "desc" }, take: 20 }) : [],
    can.getAlerts ? db.notificationLog.findMany({ where: { userId: user.id, parentId }, orderBy: { createdAt: "desc" }, take: 5 }) : [],
    can.getAlerts ? db.whatsappLink.findFirst({ where: { userId: user.id, parentId: null, phone: { not: null } } }) : null,
  ]);
  const name = firstName(parent.fullName);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-28">
      <LiveRefresh seconds={20} />
      {others.length > 1 && <nav aria-label="Shared with me" className="mb-4 flex flex-wrap gap-2">{others.map((o) => <Link key={o.id} href={`/dashboard/shared/${o.parent.id}`} aria-current={o.parent.id === parentId ? "page" : undefined} className={`btn ${o.parent.id === parentId ? "btn-primary" : "btn-quiet"}`}>{firstName(o.parent.fullName)}</Link>)}</nav>}
      <PageHead title={parent.fullName} sub={`Shared with you by ${link.invitedBy}. You see: ${CAN_KEYS.filter((k) => can[k]).map((k) => CAN[k].label.toLowerCase()).join(", ") || "the to-do list"}.`} />
      {alerts.length > 0 && <section className="mb-6 rounded-[14px] bg-clay-soft p-4" aria-label="Safety alerts"><h2 className="mb-2 font-semibold">Safety alerts</h2><ul className="space-y-2">{alerts.map((a) => <li key={a.id}>{a.body}<span className="block text-sm text-muted">{fmtDay(a.createdAt)}, {fmtTime(a.createdAt)}</span></li>)}</ul></section>}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="card p-5"><h2 className="display mb-3 text-3xl">To do</h2><TaskList parentId={parentId} tasks={tasks} today={istDate()} /></section>
        <section className="card p-5"><h2 className="display mb-1 text-3xl">Coming up</h2><CalendarList items={items} /></section>
        {can.seeHealth && <section className="card p-5"><h2 className="display mb-3 text-3xl">Health</h2>
          <h3 className="font-semibold text-muted">Medicines today</h3>{meds.length ? <ul className="mb-4 divide-y divide-line">{meds.map(toMedView).map((m) => <li key={m.id} className="flex justify-between gap-3 py-2"><span><strong>{m.name}</strong> {m.dosage}<span className="block text-sm text-muted">{SLOT_LABEL[m.slot]}</span></span><span className={`tag self-center ${m.taken ? "tag-teal" : ""}`}>{m.taken ? "Taken" : "Not ticked yet"}</span></li>)}</ul> : <p className="mb-4 text-muted">None on the list.</p>}
          <h3 className="font-semibold text-muted">Latest readings</h3>{vitals.length ? <ul className="mb-4 divide-y divide-line">{vitals.map((v) => <li key={v.id} className="flex justify-between gap-3 py-2"><span>{fmtDate(v.recordedAt)}</span><span className="text-right font-mono">{[v.systolic && `BP ${v.systolic}/${v.diastolic}`, v.bloodSugar && `Sugar ${v.bloodSugar}`, v.pulse && `Pulse ${v.pulse}`].filter(Boolean).join(", ")}</span></li>)}</ul> : <p className="mb-4 text-muted">No readings yet.</p>}
          <h3 className="font-semibold text-muted">Visit reports</h3>{reports.length ? reports.map((r) => <details key={r.id} className="border-b border-line py-2"><summary className="link cursor-pointer">{fmtDate(r.publishedToFamilyAt!)}</summary><div className="mt-3"><ReportView r={r} /></div></details>) : <p className="text-muted">No reports yet.</p>}
        </section>}
        {can.seeDocuments && <section className="card p-5"><h2 className="display mb-3 text-3xl">Documents</h2>{docs.length ? <ul className="divide-y divide-line">{docs.map((d) => <li key={d.id} className="py-3"><strong>{d.title}</strong><span className="block text-sm text-muted">{docName(d.docType)}{d.expiresOn && `, valid until ${fmtDate(d.expiresOn)}`}</span>{d.fileUrl ? <a className="link text-sm" href={d.fileUrl} target="_blank" rel="noreferrer">Open file</a> : <span className="text-sm text-muted">No file</span>}</li>)}</ul> : <Empty>No documents yet.</Empty>}</section>}
        {can.seeSpending && <section className="card p-5"><h2 className="display mb-3 text-3xl">Spending</h2>{spent.length ? <SpendingList items={spent} /> : <Empty>Nothing was bought yet.</Empty>}</section>}
      </div>
      <div className="mt-6 flex flex-wrap items-start gap-3">{can.getAlerts && !phone && <ConnectPhone label="Get alerts on WhatsApp" />}<ActionButton url={`/api/family/${link.id}`} method="DELETE" confirm={`Leave ${name}'s family circle?`} then="/dashboard" className="link cursor-pointer">Leave this circle</ActionButton></div>
    </div>
  );
}
