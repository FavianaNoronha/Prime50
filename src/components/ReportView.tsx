import type { VisitReport } from "@prisma/client";
import { TriangleAlert } from "lucide-react";
import { fmtDate, parseJson } from "@/lib/format";
import type { ExtractedMed, ExtractedVitals } from "@/lib/ai/debrief-types";

const CHANGE = { NEW: "New", CHANGED: "Dose changed", CONTINUED: "No change", STOPPED: "Stopped" } as const;

export function ReportView({ r }: { r: VisitReport }) {
  const v = parseJson<ExtractedVitals>(r.extractedVitalsJson, {});
  const meds = parseJson<ExtractedMed[]>(r.extractedMedsJson, []);
  const flags = parseJson<string[]>(r.redFlagsJson, []);
  const vitals = [v.systolic && ["Blood pressure", `${v.systolic}/${v.diastolic}`], v.bloodSugar && ["Blood sugar", `${v.bloodSugar} mg/dL`], v.pulse && ["Pulse", `${v.pulse}`]].filter(Boolean) as [string, string][];
  return (
    <div className="space-y-5">
      <p className="max-w-prose text-lg">{r.aiSummaryEn}</p>
      {flags.length > 0 && <div className="rounded-lg bg-clay-soft p-4"><p className="flex items-center gap-2 font-semibold"><TriangleAlert size={19} className="text-clay" aria-hidden /> Please watch</p><ul className="mt-1 list-disc pl-6">{flags.map((f) => <li key={f}>{f}</li>)}</ul></div>}
      {vitals.length > 0 && <dl className="flex flex-wrap gap-x-8 gap-y-3">{vitals.map(([k, x]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="font-mono text-xl font-semibold">{x}</dd></div>)}</dl>}
      {meds.length > 0 && <ul className="divide-y divide-line border-y border-line">{meds.map((m, i) => <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2.5"><span><strong>{m.name}</strong> <span className="font-mono text-sm">{m.dosage}</span>{m.note && <span className="block text-sm text-muted">{m.note}</span>}</span><span className={`tag ${m.change === "CONTINUED" ? "" : "tag-clay"}`}>{CHANGE[m.change]}</span></li>)}</ul>}
      {r.nextFollowUpDate && <p><span className="text-muted">Next review:</span> <strong>{fmtDate(r.nextFollowUpDate)}</strong></p>}
      {r.prescriptionImageUrl && <a href={r.prescriptionImageUrl} target="_blank" rel="noreferrer" className="block w-fit">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={r.prescriptionImageUrl} alt="Prescription photo" className="max-h-72 rounded-lg border border-line" /><span className="link">Open full size</span></a>}
      <details className="text-sm"><summary className="cursor-pointer text-muted">Companion&rsquo;s original notes ({r.languageDetected})</summary><p className="mt-2 whitespace-pre-wrap">{r.rawNotes}</p></details>
      <p className="text-sm text-muted">Written from the companion&rsquo;s notes and checked by them. Follow the prescription and your doctor if anything differs.</p>
    </div>
  );
}
