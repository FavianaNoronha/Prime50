"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Mic, Plus, Trash2 } from "lucide-react";
import type { Debrief, ExtractedMed } from "@/lib/ai/debrief-types";
import { SLOTS, SLOT_LABEL } from "@/lib/catalog";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";
import { VOICE_LANGS, useVoice } from "./useVoice";

export function DebriefForm({ bookingId, name }: { bookingId: string; name: string }) {
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [lang, setLang] = useState("en-IN");
  const [d, setD] = useState<Debrief | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [warning, setWarning] = useState("");
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const voice = useVoice(lang, (t) => setNotes((n) => (n ? `${n} ${t}` : t)));

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try { await fn(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const draft = () => run(async () => {
    const f = new FormData();
    f.set("bookingId", bookingId);
    f.set("notes", notes);
    if (photo) f.set("photo", photo);
    const r = await call<{ debrief: Debrief; warning?: string; photo: string | null }>("/api/ai/visit-debrief", "POST", f);
    setD(r.debrief);
    setPhotoUrl(r.photo);
    setWarning(r.warning ?? "");
    setChecked(false);
  });
  const publish = () => run(async () => {
    await call("/api/ai/visit-debrief", "POST", { bookingId, report: d });
    router.refresh();
  });
  const setMed = (i: number, patch: Partial<ExtractedMed>) => { setChecked(false); setD((x) => x && { ...x, medications: x.medications.map((m, j) => (j === i ? { ...m, ...patch } : m)) }); };
  const setVital = (k: keyof Debrief["vitals"], v: string) => { setChecked(false); setD((x) => x && { ...x, vitals: { ...x.vitals, [k]: v ? Number(v) : undefined } }); };

  if (!d)
    return (
      <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); void draft(); }}>
        <h2 className="display text-3xl">Tell us about the visit</h2>
        <p className="text-ink-2">Use Konkani, Tulu, Kannada, Telugu, Hindi or English. Say what the doctor found, every medicine with its dose, and when to come back.</p>
        <div>
          <label className="label" htmlFor="notes">Your notes</label>
          <textarea id="notes" className="field" rows={7} required minLength={10} value={voice.listening ? `${notes} ${voice.heard}`.trim() : notes} onChange={(e) => setNotes(e.target.value)} placeholder="BP 130/80. Doctor increased Telmisartan from 40 mg to 80 mg in the morning. Come back after 4 weeks." />
        </div>
        {voice.supported && (
          <div className="flex flex-wrap items-end gap-2">
            <div><label className="label" htmlFor="v-lang">Speak in</label><select id="v-lang" className="field" value={lang} onChange={(e) => setLang(e.target.value)}>{VOICE_LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
            <button type="button" className={`btn ${voice.listening ? "btn-sos" : "btn-quiet"}`} onClick={voice.listening ? voice.stop : voice.start}><Mic size={20} aria-hidden /> {voice.listening ? "Stop" : "Speak notes"}</button>
            <p className="basis-full text-sm text-muted">Phones cannot listen in Konkani or Tulu yet. Please type those.</p>
          </div>
        )}
        <div><label className="label" htmlFor="photo">Prescription photo</label><input id="photo" type="file" accept="image/jpeg,image/png,image/webp" className="field" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></div>
        <ErrorNote>{error || voice.error}</ErrorNote>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Writing the report" : "Write the report"}</button>
      </form>
    );

  return (
    <form className="card space-y-5 p-5" onSubmit={(e) => { e.preventDefault(); void publish(); }}>
      <div><h2 className="display text-3xl">Check before you send</h2><p className="text-ink-2">{name}&rsquo;s medicine list changes when you send this. Compare every name and dose with the paper.</p></div>
      {warning && <p className="rounded-lg bg-clay-soft p-3 text-sm font-semibold">{warning}</p>}
      {photoUrl && <a href={photoUrl} target="_blank" rel="noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={photoUrl} alt="Prescription" className="max-h-80 rounded-lg border border-line" /></a>}
      <div><label className="label" htmlFor="sum">Summary for the family, in English</label><textarea id="sum" className="field" rows={6} required value={d.summary_en} onChange={(e) => setD({ ...d, summary_en: e.target.value })} /></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([["systolic", "BP upper"], ["diastolic", "BP lower"], ["bloodSugar", "Sugar"], ["pulse", "Pulse"]] as const).map(([k, l]) => <div key={k}><label className="label" htmlFor={`v-${k}`}>{l}</label><input id={`v-${k}`} type="number" className="field font-mono" value={d.vitals[k] ?? ""} onChange={(e) => setVital(k, e.target.value)} /></div>)}
      </div>
      <fieldset className="space-y-3">
        <legend className="label">Medicines</legend>
        {!d.medications.length && <p className="text-muted">None found in the notes. Add any from the prescription.</p>}
        {d.medications.map((m, i) => (
          <div key={i} className="space-y-3 rounded-lg border border-line p-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
              <input aria-label="Medicine name" className="field" required value={m.name} onChange={(e) => setMed(i, { name: e.target.value })} />
              <input aria-label="Dose" className="field font-mono" required value={m.dosage} onChange={(e) => setMed(i, { dosage: e.target.value })} />
              <select aria-label="What changed" className="field" value={m.change} onChange={(e) => setMed(i, { change: e.target.value as ExtractedMed["change"] })}><option value="NEW">New</option><option value="CHANGED">Dose changed</option><option value="CONTINUED">No change</option><option value="STOPPED">Stopped</option></select>
              <button type="button" className="btn btn-quiet !px-3" aria-label={`Remove ${m.name}`} onClick={() => { setChecked(false); setD({ ...d, medications: d.medications.filter((_, j) => j !== i) }); }}><Trash2 size={18} aria-hidden /></button>
            </div>
            {m.change !== "STOPPED" && <div className="flex flex-wrap gap-x-5">{SLOTS.map((s) => <label key={s} className="flex min-h-[var(--tap)] items-center gap-2"><input type="checkbox" className="size-5 accent-teal" checked={m.slots.includes(s)} onChange={(e) => setMed(i, { slots: e.target.checked ? [...m.slots, s] : m.slots.filter((x) => x !== s) })} /> {SLOT_LABEL[s]}</label>)}</div>}
          </div>
        ))}
        <button type="button" className="btn btn-quiet" onClick={() => { setChecked(false); setD({ ...d, medications: [...d.medications, { name: "", dosage: "", slots: ["MORNING"], change: "NEW" }] }); }}><Plus size={18} aria-hidden /> Add a medicine</button>
      </fieldset>
      <div><label className="label" htmlFor="flags">Things to watch (one per line)</label><textarea id="flags" className="field" rows={2} value={d.red_flags.join("\n")} onChange={(e) => setD({ ...d, red_flags: e.target.value.split("\n") })} onBlur={() => setD({ ...d, red_flags: d.red_flags.map((x) => x.trim()).filter(Boolean) })} /></div>
      <div><label className="label" htmlFor="fu">Next review</label><input id="fu" type="date" className="field sm:!w-60" value={d.next_follow_up_date ?? ""} onChange={(e) => setD({ ...d, next_follow_up_date: e.target.value || null })} /></div>
      <label className="flex items-start gap-3 rounded-lg bg-sage p-3 font-semibold"><input type="checkbox" className="mt-1 size-5 accent-teal" required checked={checked} onChange={(e) => setChecked(e.target.checked)} /> I compared every medicine and dose with the prescription.</label>
      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-quiet" onClick={() => setD(null)}>Back to notes</button><button className="btn btn-primary" disabled={busy || !checked}>{busy ? "Sending" : "Send to family and finish"}</button></div>
    </form>
  );
}
