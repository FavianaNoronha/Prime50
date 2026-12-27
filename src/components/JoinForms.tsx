"use client";
import { useState } from "react";
import { CITIES, CITY_KEYS } from "@/lib/catalog";
import { call } from "@/lib/client";
import { TIERS, TIER_KEYS } from "@/lib/dispatch-rules";
import { ErrorNote } from "./bits";

function useSend() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return { busy, error, send: async (url: string, data: object, next?: string) => { setBusy(true); setError(""); try { const { home } = await call<{ home: string }>(url, "POST", data); location.assign(next ?? home); } catch (e) { setError((e as Error).message); setBusy(false); } } };
}
const fields = (f: HTMLFormElement) => Object.fromEntries([...new FormData(f)].filter(([, v]) => typeof v === "string" && v.trim()));

export function GoogleDemo() {
  const { busy, error, send } = useSend();
  return <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void send("/api/auth/google/demo", fields(e.currentTarget)); }}>
    <div><label className="label" htmlFor="g-name">Name on the pretend Google account</label><input id="g-name" name="name" className="field" required minLength={2} maxLength={80} /></div>
    <ErrorNote>{error}</ErrorNote><button className="btn btn-primary w-full" disabled={busy}>Continue</button></form>;
}

/** The few details after a proved number or Google account. */
export function DetailsForm({ name, byPhone, helper, invited, next }: { name: string; byPhone: boolean; helper: boolean; invited: { id: string; member: string; by: string }[]; next?: string }) {
  const [as, setAs] = useState<"FAMILY" | "HELPER">(helper ? "HELPER" : "FAMILY");
  const { busy, error, send } = useSend();
  return (
    <div className="space-y-5">
      {invited.map((i) => <section key={i.id} className="rounded-[14px] bg-sage p-4"><p className="mb-3 text-lg"><strong>{i.by}</strong> added this number for <strong>{i.member}</strong>. Is that you?</p><button className="btn btn-primary" disabled={busy} onClick={() => send("/api/auth/join", { as: "MEMBER", parentId: i.id })}>Yes, I am {i.member}</button></section>)}
      {invited.length > 0 && <p className="font-semibold">Not you? Make your own account.</p>}
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void send("/api/auth/join", { as, ...fields(e.currentTarget) }, as === "FAMILY" ? next : undefined); }}>
        <fieldset><legend className="label">I am here to</legend><div className="grid gap-2 sm:grid-cols-2">{([["FAMILY", "Get help for my family or me"], ["HELPER", "Work as a companion"]] as const).map(([k, l]) => <label key={k} className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-[14px] border p-3 ${as === k ? "border-teal bg-sage font-semibold" : "border-line"}`}><input type="radio" name="kind" value={k} checked={as === k} onChange={() => setAs(k)} />{l}</label>)}</div></fieldset>
        <div><label className="label" htmlFor="name">Your full name</label><input id="name" name="name" className="field" autoComplete="name" defaultValue={name} required minLength={2} maxLength={80} /></div>
        {as === "FAMILY" ? <>
          <div><label className="label" htmlFor="payerSegment">Who is this for?</label><select id="payerSegment" name="payerSegment" className="field"><option value="INTER_STATE">A parent in another Indian city (pay in ₹)</option><option value="NRI">A parent in India, I live abroad (pay in $)</option><option value="SAME_CITY">A parent in my own city (pay in ₹)</option><option value="SELF_PAYING">Me. I am 50 or over (pay in ₹)</option></select></div>
          {byPhone ? <div><label className="label" htmlFor="email">Email (optional)</label><input id="email" name="email" type="email" className="field" autoComplete="email" /></div> : <div><label className="label" htmlFor="phone">Phone or WhatsApp number (optional)</label><input id="phone" name="phone" type="tel" className="field" autoComplete="tel" maxLength={20} /></div>}
        </> : <>
          {!byPhone && <div><label className="label" htmlFor="phone">Mobile number</label><input id="phone" name="phone" type="tel" className="field" autoComplete="tel" required minLength={8} maxLength={20} /></div>}
          <div><label className="label" htmlFor="city">Where would you work?</label><select id="city" name="city" className="field">{CITY_KEYS.map((c) => <option key={c} value={c}>{CITIES[c].label}</option>)}</select></div>
          <div><label className="label" htmlFor="tier">What work can you do?</label><select id="tier" name="tier" className="field">{TIER_KEYS.map((t) => <option key={t} value={t}>{TIERS[t].name}: {TIERS[t].check}</option>)}</select></div>
          <div><label className="label" htmlFor="languages">Languages you speak</label><input id="languages" name="languages" className="field" placeholder="Konkani, Kannada, English" required minLength={2} maxLength={120} /></div>
          <div><label className="label" htmlFor="qualification">Your training or experience</label><input id="qualification" name="qualification" className="field" placeholder="GNM nursing, 3 years" required minLength={2} maxLength={160} /></div>
        </>}
        <ErrorNote>{error}</ErrorNote>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "One moment" : as === "HELPER" ? "Start my application" : "Create my account"}</button>
      </form>
    </div>
  );
}
