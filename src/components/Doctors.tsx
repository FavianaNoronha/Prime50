import type { MemberDoctor, ParentProfile } from "@prisma/client";
import { Stethoscope } from "lucide-react";
import { ActionButton } from "./ActionButton";
import { JsonForm } from "./JsonForm";

/** The member's own doctors, hospital and insurance. We take them to these, never to a doctor of our choosing. */
export function Doctors({ parent, doctors, hospitals, name }: { parent: Pick<ParentProfile, "id" | "preferredHospital" | "insurer" | "tpa">; doctors: MemberDoctor[]; hospitals: string[]; name: string }) {
  return (
    <section id="doctors" className="card scroll-mt-32 p-5" aria-label="Doctors and insurance">
      <h2 className="display text-3xl">Doctors and insurance</h2>
      <p className="mb-3 max-w-prose text-muted">{name} keeps the doctors they trust. When you book a doctor visit, we take them there.</p>
      {doctors.length > 0 && <ul className="mb-4 divide-y divide-line">{doctors.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="flex min-w-0 gap-3"><Stethoscope size={22} className="mt-0.5 shrink-0 text-teal" aria-hidden /><div className="min-w-0"><p className="break-words font-semibold">{d.name}</p><p className="break-words text-sm text-muted">{[d.speciality, d.clinic, d.phone].filter(Boolean).join(", ")}</p></div></div>
          <ActionButton url={`/api/doctors/${d.id}`} method="DELETE" confirm={`Remove ${d.name}?`} className="link cursor-pointer text-sm">Remove</ActionButton></li>))}</ul>}
      <details open={!doctors.length}><summary className="link cursor-pointer">Add a doctor</summary>
        <JsonForm url={`/api/parents/${parent.id}/doctors`} submit="Save doctor" done="Saved" className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="dr-name">Doctor&rsquo;s name</label><input id="dr-name" name="name" className="field" required minLength={2} maxLength={80} /></div>
            <div><label className="label" htmlFor="dr-clinic">Clinic or hospital</label><input id="dr-clinic" name="clinic" list="dr-places" className="field" required minLength={3} maxLength={120} /></div>
            <div><label className="label" htmlFor="dr-what">What they treat (optional)</label><input id="dr-what" name="speciality" className="field" maxLength={60} placeholder="Heart, diabetes, family doctor" /></div>
            <div><label className="label" htmlFor="dr-phone">Clinic phone (optional)</label><input id="dr-phone" name="phone" type="tel" className="field" maxLength={20} /></div>
          </div>
        </JsonForm>
      </details>
      <datalist id="dr-places">{hospitals.map((h) => <option key={h} value={h} />)}</datalist>
      <div className="mt-5 border-t border-line pt-4">
        {/* A new key after saving, so the form shows what is stored. */}
        <JsonForm key={`${parent.preferredHospital}|${parent.insurer}|${parent.tpa}`} url={`/api/parents/${parent.id}/care`} method="PATCH" submit="Save these" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label" htmlFor="ca-hosp">Preferred hospital</label><input id="ca-hosp" name="preferredHospital" list="dr-places" className="field" maxLength={120} defaultValue={parent.preferredHospital ?? ""} /></div>
            <div><label className="label" htmlFor="ca-ins">Health insurance company</label><input id="ca-ins" name="insurer" className="field" maxLength={80} defaultValue={parent.insurer ?? ""} /></div>
            <div><label className="label" htmlFor="ca-tpa">TPA, if there is one</label><input id="ca-tpa" name="tpa" className="field" maxLength={80} defaultValue={parent.tpa ?? ""} /></div>
          </div>
          <p className="text-sm text-muted">The TPA is the company named on the insurance card that handles cashless claims. Keep the policy itself in <a className="link" href="/dashboard/documents">Documents</a>. In an emergency our desk sees the preferred hospital beside the nearest ones, and the nearest may come first.</p>
        </JsonForm>
      </div>
    </section>
  );
}
