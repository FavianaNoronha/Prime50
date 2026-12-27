import type { Metadata } from "next";
import { HomePlace } from "@/components/HomePin";
import { JsonForm } from "@/components/JsonForm";
import { PageHead } from "@/components/bits";
import { requirePage } from "@/lib/auth";
import { istDate } from "@/lib/format";

export const metadata: Metadata = { title: "Add a member" };

export default async function Page() {
  const user = await requirePage("PAYER");
  const self = user.payerSegment === "SELF_PAYING";
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 pb-28">
      <PageHead title={self ? "Tell us about you" : "Add a member"} sub="These details go on the member card and help us in an emergency. Only you and our team can see them." />
      <div className="card p-5">
        <JsonForm url="/api/parents" submit="Create member card" then="/dashboard" numbers={["lat", "lng"]} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className="label" htmlFor="fullName">Full name</label><input id="fullName" name="fullName" className="field" defaultValue={self ? user.name : ""} required /></div>
            <div><label className="label" htmlFor="relation">They are</label><select id="relation" name="relation" className="field" defaultValue={self ? "Self" : "Mother"}><option value="Mother">My mother</option><option value="Father">My father</option><option value="Parent">Another relative</option><option value="Self">Me</option></select></div>
            <div><label className="label" htmlFor="dob">Date of birth</label><input id="dob" name="dob" type="date" className="field" max={istDate()} required /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="phone">Their phone</label><input id="phone" name="phone" type="tel" className="field" /></div>
            <HomePlace />
            <div><label className="label" htmlFor="languages">Languages they speak</label><input id="languages" name="languages" className="field" placeholder="Konkani, English" required /></div>
            <div><label className="label" htmlFor="preferredHospital">Preferred hospital</label><input id="preferredHospital" name="preferredHospital" className="field" /></div>
            <div><label className="label" htmlFor="doctorName">Their doctor</label><input id="doctorName" name="doctorName" className="field" maxLength={80} /></div>
            <div><label className="label" htmlFor="doctorClinic">Doctor&rsquo;s clinic</label><input id="doctorClinic" name="doctorClinic" className="field" maxLength={120} /></div>
            <div><label className="label" htmlFor="insurer">Health insurance company</label><input id="insurer" name="insurer" className="field" maxLength={80} /></div>
            <div><label className="label" htmlFor="bloodGroup">Blood group</label><select id="bloodGroup" name="bloodGroup" className="field"><option value="">Not sure</option>{["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => <option key={b}>{b}</option>)}</select></div>
            <div><label className="label" htmlFor="allergies">Allergies</label><input id="allergies" name="allergies" className="field" placeholder="Penicillin, or none known" /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="chronicConditions">Health conditions</label><input id="chronicConditions" name="chronicConditions" className="field" /></div>
            <div><label className="label" htmlFor="emergencyContactName">Emergency contact</label><input id="emergencyContactName" name="emergencyContactName" className="field" defaultValue={self ? "" : user.name} /></div>
            <div><label className="label" htmlFor="emergencyContactPhone">Their phone</label><input id="emergencyContactPhone" name="emergencyContactPhone" type="tel" className="field" defaultValue={self ? "" : user.phone ?? ""} /></div>
          </div>
        </JsonForm>
      </div>
    </div>
  );
}
