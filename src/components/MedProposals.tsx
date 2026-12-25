"use client";
import type { MedProposal } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pill } from "lucide-react";
import { call } from "@/lib/client";
import { parseJson } from "@/lib/format";
import { ErrorNote } from "./bits";

const TIMES = [["MORNING", "Morning"], ["AFTERNOON", "Afternoon"], ["EVENING", "Evening"]] as const;

function One({ m }: { m: MedProposal }) {
  const router = useRouter();
  const [dosage, setDosage] = useState(m.dosage);
  const [slots, setSlots] = useState<string[]>(parseJson(m.slotsJson, []));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const say = async (approve: boolean) => {
    setBusy(true); setError("");
    try { await call(`/api/med-proposals/${m.id}`, "PATCH", approve ? { approve, dosage, slots } : { approve }); router.refresh(); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  const stop = m.change === "STOPPED";
  return (
    <li className="space-y-3 py-4">
      <p><strong className="text-lg">{m.name}</strong> <span className="tag tag-clay">{stop ? "Stop" : m.change === "NEW" ? "New" : "Dose change"}</span>{m.note && <span className="block text-sm text-muted">{m.note}</span>}</p>
      {!stop && <div className="flex flex-wrap items-end gap-4"><div><label className="label" htmlFor={`pd-${m.id}`}>Dose</label><input id={`pd-${m.id}`} className="field w-40 font-mono" value={dosage} onChange={(e) => setDosage(e.target.value)} /></div><fieldset className="flex flex-wrap gap-x-4"><legend className="label">When</legend>{TIMES.map(([k, l]) => <label key={k} className="flex min-h-[var(--tap)] items-center gap-2"><input type="checkbox" className="size-5 accent-teal" checked={slots.includes(k)} onChange={(e) => setSlots((s) => (e.target.checked ? [...s, k] : s.filter((x) => x !== k)))} />{l}</label>)}</fieldset></div>}
      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-primary" disabled={busy} onClick={() => void say(true)}>{stop ? "Yes, remove it" : "It matches, add it"}</button><button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void say(false)}>Ignore this</button></div>
    </li>
  );
}

/** Medicines read by machine wait here. Nothing reaches the pill list until someone compares it with the paper. */
export function MedProposals({ items, docs = {} }: { items: MedProposal[]; docs?: Record<string, string> }) {
  const files = [...new Set(items.map((m) => m.docId && docs[m.docId]).filter(Boolean))] as string[];
  return (
    <section className="card border-clay p-5" aria-label="Medicines to check">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Pill size={22} className="text-clay" aria-hidden /> Medicines to check ({items.length})</h2>
      <p className="mt-1 text-sm">We read these from a paper someone sent. Handwriting can be misread, so please compare each one with the prescription. Nothing has changed yet. {files.map((f, i) => <a key={f} href={f} target="_blank" rel="noreferrer" className="link">Open the paper{files.length > 1 ? ` ${i + 1}` : ""} </a>)}</p>
      <ul className="divide-y divide-line">{items.map((m) => <One key={m.id} m={m} />)}</ul>
    </section>
  );
}
