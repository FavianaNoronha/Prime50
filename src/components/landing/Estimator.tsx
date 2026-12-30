"use client";
import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import { MIN_AGE, PLANS, REGIONS, pointsOf, regionOf, type Currency, type Region } from "@/lib/catalog";
import { money } from "@/lib/format";
import { PODS } from "@/lib/zones";
import type { Switches } from "@/lib/features";

export function Estimator({ on }: { on: Switches }) {
  const [age, setAge] = useState("68");
  const [city, setCity] = useState<Region>("hyderabad");
  const [currency, setCurrency] = useState<Currency>("INR");
  const n = Number(age);
  const valid = age !== "" && Number.isInteger(n) && n > 0 && n <= 115;
  const eligible = valid && n >= MIN_AGE;
  const open = PODS.some((p) => p.open && p.cities.some((c) => regionOf(c) === city));

  return (
    <div>
      <div className="card grid gap-4 p-5 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="est-age">Their age, or yours</label>
          <input id="est-age" className="field font-mono" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))} />
        </div>
        <div>
          <label className="label" htmlFor="est-city">Where they live</label>
          <select id="est-city" className="field" value={city} onChange={(e) => setCity(e.target.value as Region)}>
            {Object.entries(REGIONS).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}
          </select>
        </div>
        <fieldset>
          <legend className="label">Pay in</legend>
          <div className="flex gap-2">
            {(["INR", "USD"] as const).map((c) => (
              <button key={c} type="button" aria-pressed={currency === c} onClick={() => setCurrency(c)} className={`btn flex-1 ${currency === c ? "btn-primary" : "btn-quiet"}`}>
                {c === "INR" ? "₹ UPI" : "$ Global"}
              </button>
            ))}
          </div>
        </fieldset>
        <p aria-live="polite" className="sm:col-span-3">
          {!valid ? <span className="text-muted">Type an age to check.</span>
            : !eligible ? <><strong>Not yet.</strong> Membership opens at {MIN_AGE}, so that is {MIN_AGE - n} {MIN_AGE - n === 1 ? "year" : "years"} away. You can still join for a parent.</>
            : !open ? <><strong className="text-teal">Eligible.</strong> We are not open there yet. Today we serve Gachibowli, Kondapur, HITEC City and Madhapur in Hyderabad. You can leave your number for the waiting list when you add a member.</>
            : <><strong className="text-teal">Eligible.</strong> At {n}, the member card comes free with any plan. Companions in {REGIONS[city].label} speak {REGIONS[city].languages.slice(0, 3).join(", ")}.</>}
        </p>
      </div>

      <div className={`mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4 ${eligible && open ? "" : "opacity-60"}`}>
        {PLANS.map((p) => (
          <article key={p.id} className={`flex flex-col rounded-[14px] p-5 ${p.popular ? "bg-teal-deep text-white" : "card"}`}>
            <h3 className="font-semibold">{p.name}</h3>
            {p.popular && <p className="text-sm text-white/85">Our suggested plan</p>}
            <p className="mt-3"><span className="font-mono text-2xl font-semibold">{money(currency === "INR" ? p.inr : p.usd, currency)}</span> <span className={`text-sm ${p.popular ? "text-white/85" : "text-muted"}`}>{p.period}</span></p>
            <ul className="mb-5 mt-4 space-y-2 text-sm">
              {pointsOf(p, on).map((x) => <li key={x} className="flex gap-2"><Check size={17} className="mt-0.5 shrink-0" aria-hidden />{x}</li>)}
            </ul>
            <Link href="/register" className={`btn mt-auto ${p.popular ? "bg-white text-teal-deep hover:bg-sage" : "btn-quiet"}`}>{p.id === "PAY_PER_VISIT" ? "Book one visit" : "Choose plan"}</Link>
          </article>
        ))}
      </div>
    </div>
  );
}
