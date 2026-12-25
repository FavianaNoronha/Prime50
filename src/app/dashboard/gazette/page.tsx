import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { PrintNow } from "@/components/PrintButton";
import { EasyBar } from "@/components/MemberShell";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { PageHead } from "@/components/bits";
import { BRAND, CITY_KEYS, SLOTS, SLOT_LABEL, regionOf, service } from "@/lib/catalog";
import { db } from "@/lib/db";
import { firstName, fmtDayLong, fmtTime, initials, istDayStart } from "@/lib/format";
import { withParent } from "@/lib/member";
import { callQr } from "@/lib/qr";

export const metadata: Metadata = { title: "Sunday Fridge Gazette" };

export default async function Page() {
  const { user, parents, parent } = await withParent();
  const from = istDayStart(), to = istDayStart(7);
  const near = CITY_KEYS.filter((c) => regionOf(c) === regionOf(parent.city));
  const [visits, meds, card, event, lastCompanion] = await Promise.all([
    db.booking.findMany({ where: { parentId: parent.id, status: { in: ["PENDING", "ASSIGNED", "EN_ROUTE", "IN_PROGRESS"] }, scheduledAt: { gte: from, lt: to } }, include: { companion: { include: { user: true } } }, orderBy: { scheduledAt: "asc" } }),
    db.medication.findMany({ where: { parentId: parent.id, isActive: true }, orderBy: { name: "asc" } }),
    db.memoryPostcard.findFirst({ where: { parentId: parent.id, transcriptEn: { not: null } }, orderBy: { createdAt: "desc" } }),
    db.communityEvent.findFirst({ where: { city: { in: near }, eventDate: { gte: new Date(), lt: to } }, orderBy: { eventDate: "asc" } }),
    db.booking.findFirst({ where: { parentId: parent.id, companionId: { not: null }, status: { not: "CANCELLED" } }, orderBy: { scheduledAt: "desc" }, include: { companion: { include: { user: true } } } }),
  ]);
  const who = visits.find((v) => v.companion)?.companion ?? lastCompanion?.companion ?? null;
  const qr = parent.emergencyContactPhone ? await callQr(parent.emergencyContactPhone) : null;
  const rows = [...new Set(meds.map((m) => `${m.name}|${m.dosage}`))].map((k) => { const g = meds.filter((m) => `${m.name}|${m.dosage}` === k); return { name: g[0].name, dosage: g[0].dosage, how: g[0].instructions, slots: g.map((m) => m.scheduleSlot) }; });
  const quote = card?.transcriptEn && card.transcriptEn.length > 190 ? `${card.transcriptEn.slice(0, 190).replace(/\s+\S*$/, "")}…` : card?.transcriptEn;

  // A full week still prints on one sheet: the more lines there are, the smaller they print. 1000 is a little under one A4 page in CSS pixels.
  const fit = Math.max(0.6, Math.min(1, 1000 / (745 + 68 * visits.length + 62 * rows.length))).toFixed(3);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-28">
      <div className="no-print">
        <EasyBar user={user} parent={parent} />
        <PageHead title="Sunday Fridge Gazette" sub="The week on one page, in large print. Put it on the fridge."><div className="flex flex-wrap gap-2"><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /><PrintNow>Print Sunday Fridge Gazette</PrintNow></div></PageHead>
      </div>
      <article className="print-sheet gazette" style={{ "--gz": fit } as CSSProperties} aria-label="Sunday Fridge Gazette">
        <header>
          <p className="gz-small">{BRAND} Family Edition <span>{firstName(parent.fullName)}&rsquo;s copy</span></p>
          <h2>The Sunday Fridge Gazette</h2>
          <p className="gz-small">{fmtDayLong(from)} to {fmtDayLong(istDayStart(6))} <span>Priceless</span></p>
        </header>
        <section aria-label="This week's visits">
          <h3>This week</h3>
          {visits.length ? <ul className="gz-visits">{visits.map((v) => <li key={v.id}><strong>{fmtDayLong(v.scheduledAt)}, {fmtTime(v.scheduledAt)}</strong><span>{service(v.serviceType).name}, {v.hospitalOrLocation}. {v.companion ? `${v.companion.user.name} will be with you.` : "We are choosing your companion."}</span></li>)}</ul> : <p>No visits this week. Enjoy the quiet.</p>}
          {event && <p className="gz-club"><strong>Club:</strong> {event.title}, {fmtDayLong(event.eventDate)}, {fmtTime(event.eventDate)}, {event.location}.</p>}
        </section>
        <section aria-label="Medicines">
          <h3>Medicines, every day</h3>
          {rows.length ? (
            <table><thead><tr><th scope="col">Medicine</th>{SLOTS.map((s) => <th key={s} scope="col">{SLOT_LABEL[s]}</th>)}</tr></thead>
              <tbody>{rows.map((r) => <tr key={r.name + r.dosage}><th scope="row">{r.name}<span>{r.dosage}{r.how ? `. ${r.how}` : ""}</span></th>{SLOTS.map((s) => <td key={s}>{r.slots.includes(s) ? <><span aria-hidden>●</span><span className="sr-only">Take</span></> : <span className="sr-only">None</span>}</td>)}</tr>)}</tbody></table>
          ) : <p>No medicines on the list.</p>}
          <p className="gz-note">Follow the doctor&rsquo;s prescription if anything here differs.</p>
        </section>
        <div className="gz-foot">
          <section aria-label="Your companion"><h3>Your companion</h3>{who ? <div className="gz-who"><span className="gz-photo" role="img" aria-label={`${who.user.name}, no photo yet`}>{initials(who.user.name)}</span><p><strong>{who.user.name}</strong>{who.user.phone && <><br /><b>{who.user.phone}</b></>}<br />{who.qualification}</p></div> : <p>Not chosen yet.</p>}
            {quote && <blockquote>&ldquo;{quote}&rdquo;</blockquote>}
          </section>
          <section aria-label="Call family" className="gz-call"><h3>Scan to call {parent.emergencyContactName ? firstName(parent.emergencyContactName) : "family"}</h3>{qr ? <>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={qr} alt={`QR code that calls ${parent.emergencyContactName ?? "family"}`} width={210} height={210} /><p><b>{parent.emergencyContactPhone}</b></p></> : <p>Add a family phone number to show the code here.</p>}</section>
        </div>
        <footer>Emergency: <b>112</b>. Cyber fraud: <b>1930</b>.</footer>
      </article>
    </div>
  );
}
