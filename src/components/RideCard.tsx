"use client";
import { RIDES, RIDE_KEYS, VEHICLES, VEHICLE_KEYS, rideLine } from "@/lib/rides";
import { JsonForm } from "./JsonForm";

export function RideCard({ id, ride, vehicle }: { id: string; ride: string | null; vehicle: string | null }) {
  return (
    <section className="card p-5" aria-label="The ride"><h2 className="mb-1 font-semibold text-muted">The ride</h2>
      <p>{rideLine({ ride, vehicle }) ?? "Not chosen yet."}</p>{vehicle && <p className="mt-1 text-sm text-muted">The fare is separate from the visit price.</p>}
      <details key={`${ride}${vehicle}`} className="mt-2"><summary className="link cursor-pointer">Change</summary>
        <JsonForm url={`/api/bookings/${id}/ride`} method="PATCH" submit="Save the ride" className="mt-3 space-y-3">
          <div><label className="label" htmlFor="r-who">Who arranges it?</label><select id="r-who" name="ride" className="field" defaultValue={ride ?? "FAMILY"}>{RIDE_KEYS.map((k) => <option key={k} value={k}>{RIDES[k].label}</option>)}</select></div>
          <div><label className="label" htmlFor="r-what">Cab or auto</label><select id="r-what" name="vehicle" className="field" defaultValue={vehicle ?? "CAB"}>{VEHICLE_KEYS.map((k) => <option key={k} value={k}>{VEHICLES[k].label}</option>)}</select><p className="mt-1 text-sm text-muted">An auto is only for 1 to 3 km.</p></div>
        </JsonForm>
      </details>
    </section>
  );
}
