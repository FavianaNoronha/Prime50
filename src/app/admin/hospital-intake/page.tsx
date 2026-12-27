import type { Metadata } from "next";
import { ActionButton } from "@/components/ActionButton";
import { SecretForm } from "@/components/AdminBits";
import { JsonForm } from "@/components/JsonForm";
import { Empty, PageHead } from "@/components/bits";
import { requirePage } from "@/lib/auth";
import { CITIES, CITY_KEYS, REGIONS } from "@/lib/catalog";
import { db } from "@/lib/db";
import { fmtDate, istDate } from "@/lib/format";
import { mayOpen } from "@/lib/staff-rules";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Hospital intake" };
const LABEL = { NEW: "New", CONTACTED: "Family contacted", ACTIVATED: "Active", DECLINED: "Declined" } as const;

export default async function Page() {
  const user = await requirePage("ADMIN", "HOSPITAL_DESK");
  // A hospital desk can send patients in, but only our team sees the list.
  if (user.role === "ADMIN" && !mayOpen(user, "CUSTOMERS")) redirect("/admin");
  const rows = user.role === "ADMIN" ? await db.hospitalReferral.findMany({ orderBy: { createdAt: "desc" } }) : [];
  const F = ({ n, l, t = "text", wide, ...x }: { n: string; l: string; t?: string; wide?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) => <div className={wide ? "sm:col-span-2" : ""}><label className="label" htmlFor={`h-${n}`}>{l}</label><input id={`h-${n}`} name={n} type={t} className="field" required {...x} /></div>;
  return (
    <>
      <PageHead title="Hospital intake" sub="A patient going home soon. It takes about a minute." />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <JsonForm url="/api/admin/hospital-referrals" numbers={["patientAge", "packDays"]} submit="Send referral" done="Referral saved. We will call the family.">
            <div className="grid gap-3 sm:grid-cols-2">
              <F n="hospitalName" l="Hospital" wide list="h-list" /><datalist id="h-list">{Object.values(REGIONS).flatMap((r) => r.hospitals).map((h) => <option key={h} value={h} />)}</datalist>
              <F n="patientName" l="Patient" /><F n="patientAge" l="Age" t="number" min={1} max={115} />
              <F n="familyContact" l="Family contact" /><F n="familyPhone" l="Their phone" t="tel" />
              <F n="dischargeDate" l="Discharge date" t="date" min={istDate()} />
              <div><label className="label" htmlFor="h-pack">Pack</label><select id="h-pack" name="packDays" className="field" defaultValue="30"><option value="15">15 days</option><option value="30">30 days</option></select></div>
              <div className="sm:col-span-2"><label className="label" htmlFor="h-city">Going home to</label><select id="h-city" name="city" className="field">{CITY_KEYS.map((c) => <option key={c} value={c}>{CITIES[c].label}</option>)}</select></div>
              <F n="diagnosis" l="Diagnosis" wide /><F n="careNeeded" l="Care needed" wide placeholder="Day nurse, physio, follow-up escort" />
            </div>
          </JsonForm>
        </section>
        {user.role === "ADMIN" && (
          <section className="space-y-3">
            {rows.length ? rows.map((r) => (
              <article key={r.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2"><p className="font-semibold">{r.patientName}, {r.patientAge}</p><span className={`tag ${r.status === "NEW" ? "tag-clay" : r.status === "ACTIVATED" ? "tag-teal" : ""}`}>{LABEL[r.status]}</span></div>
                <p className="text-sm">{r.hospitalName}. Home on {fmtDate(r.dischargeDate)}. {r.packDays}-day pack</p><p className="mt-1">{r.diagnosis}. {r.careNeeded}</p><p className="mt-1 text-sm text-muted">Call {r.familyContact}, {r.familyPhone}</p>
                {!["ACTIVATED", "DECLINED"].includes(r.status) && (
                  <><div className="mt-3 flex flex-wrap gap-2">{r.status === "NEW" && <ActionButton url={`/api/admin/hospital-referrals/${r.id}`} data={{ action: "status", status: "CONTACTED" }}>Family contacted</ActionButton>}<ActionButton url={`/api/admin/hospital-referrals/${r.id}`} data={{ action: "status", status: "DECLINED" }} confirm="Mark as declined?">Declined</ActionButton></div>
                    <details className="mt-3"><summary className="link cursor-pointer">Start the pack</summary><div className="mt-3"><SecretForm url={`/api/admin/hospital-referrals/${r.id}`} method="PATCH" extra={{ action: "activate" }} submit="Create member and start">
                      {([["email", "Family email", "email"], ["address", "Home address", "text"], ["languages", "Languages", "text"]] as const).map(([n, l, t]) => <div key={n}><label className="label" htmlFor={`${r.id}-${n}`}>{l}</label><input id={`${r.id}-${n}`} name={n} type={t} className="field" required /></div>)}
                    </SecretForm></div></details></>
                )}
              </article>
            )) : <Empty>No referrals yet.</Empty>}
          </section>
        )}
      </div>
    </>
  );
}
