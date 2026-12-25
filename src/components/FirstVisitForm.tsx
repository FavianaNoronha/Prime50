"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Visit } from "@/lib/ai/guide";
import { CITIES, CITY_KEYS, MIN_AGE, service } from "@/lib/catalog";
import { call } from "@/lib/client";
import { istDate, money } from "@/lib/format";
import { checkEligibility } from "@/lib/membership";
import { ErrorNote } from "./bits";

const KEY = "p50_visit";
/** Carries a visit prepared in the guide to the booking page. It stays in this browser tab, not in the address. */
export const keepVisit = (v: Visit) => sessionStorage.setItem(KEY, JSON.stringify(v));
export function takeVisit(): Visit | null {
  const raw = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  try {
    const v = raw ? (JSON.parse(raw) as Visit) : null;
    return v && service(v.serviceType) && v.date >= istDate() ? v : null;
  } catch { return null; }
}

/** Sign-up, the 50+ check and the booking in one short form. */
export function FirstVisitForm({ visit }: { visit: Visit }) {
  const [who, setWho] = useState("Mother");
  const [where, setWhere] = useState("INTER_STATE");
  const [dob, setDob] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const self = who === "Self";
  const s = service(visit.serviceType);
  const age = dob ? checkEligibility(dob) : null;
  useEffect(() => { form.current?.scrollIntoView({ block: "start" }); form.current?.querySelector("select")?.focus({ preventScroll: true }); }, []);
  const price = s.quote ? "" : where === "NRI" && !self ? money(s.usd, "USD") : money(s.inr, "INR");
  return (
    <form ref={form} aria-label="Book your first visit" className="card scroll-mt-4 space-y-4 p-4" onSubmit={async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
      setBusy(true);
      setError("");
      try {
        const r = await call<{ visit: string }>("/api/welcome", "POST", {
          visit,
          account: { name: d.name, email: d.email, phone: d.phone, password: d.password, payerSegment: self ? "SELF_PAYING" : where },
          member: { fullName: self ? d.name : d.fullName, relation: who, dob, city: d.city, address: d.address, languages: d.languages },
        });
        location.assign(r.visit);
      } catch (err) { setError((err as Error).message); setBusy(false); }
    }}>
      <h3 className="display text-2xl">Last step</h3>
      <div><label className="label" htmlFor="fv-who">Who is the visit for?</label><select id="fv-who" className="field" value={who} onChange={(e) => setWho(e.target.value)}><option value="Mother">My mother</option><option value="Father">My father</option><option value="Parent">Another relative</option><option value="Self">Me</option></select></div>
      {!self && <div><label className="label" htmlFor="fv-full">Their full name</label><input id="fv-full" name="fullName" className="field" required minLength={2} maxLength={80} /></div>}
      <div>
        <label className="label" htmlFor="fv-dob">{self ? "Your" : "Their"} date of birth</label>
        <input id="fv-dob" type="date" className="field" max={istDate()} required value={dob} onChange={(e) => setDob(e.target.value)} />
        {age && <p role="status" className={`mt-1 font-semibold ${age.eligible ? "text-teal" : "text-sos"}`}>{age.eligible ? `${age.age}: eligible` : `Membership opens at ${MIN_AGE}, so not yet.`}</p>}
      </div>
      <div><label className="label" htmlFor="fv-city">{self ? "Your" : "Their"} city</label><select id="fv-city" name="city" className="field">{CITY_KEYS.map((c) => <option key={c} value={c}>{CITIES[c].label}</option>)}</select></div>
      <div><label className="label" htmlFor="fv-address">{self ? "Your" : "Their"} home address</label><input id="fv-address" name="address" className="field" required minLength={5} maxLength={300} /></div>
      <div><label className="label" htmlFor="fv-lang">Languages {self ? "you" : "they"} speak</label><input id="fv-lang" name="languages" className="field" placeholder="Konkani, English" required minLength={2} maxLength={120} /></div>
      <div className="border-t border-line pt-4"><label className="label" htmlFor="fv-name">Your name</label><input id="fv-name" name="name" className="field" autoComplete="name" required minLength={2} maxLength={80} /></div>
      {!self && <div><label className="label" htmlFor="fv-where">Where do you live?</label><select id="fv-where" className="field" value={where} onChange={(e) => setWhere(e.target.value)}><option value="INTER_STATE">Another city in India</option><option value="SAME_CITY">The same city</option><option value="NRI">Outside India (pay in $)</option></select></div>}
      <div><label className="label" htmlFor="fv-phone">Your phone or WhatsApp number</label><input id="fv-phone" name="phone" type="tel" className="field" autoComplete="tel" required minLength={8} maxLength={20} /></div>
      <div><label className="label" htmlFor="fv-email">Your email</label><input id="fv-email" name="email" type="email" className="field" autoComplete="email" required /></div>
      <div><label className="label" htmlFor="fv-pass">Choose a password (at least 8 characters)</label><input id="fv-pass" name="password" type="password" className="field" autoComplete="new-password" required minLength={8} /></div>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn btn-primary w-full" disabled={busy || age?.eligible === false}>{busy ? "One moment" : price ? `Book, and pay ${price} before the visit` : "Book the free assessment"}</button>
      <p className="text-sm text-muted">Already have an account? <Link className="link" href="/login?visit=1" onClick={() => keepVisit(visit)}>Sign in and book</Link>. By booking you agree to our <Link className="link" href="/terms">terms</Link>. Our <Link className="link" href="/privacy">privacy page</Link> says what we keep.</p>
    </form>
  );
}
