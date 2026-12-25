import { CircleCheck, OctagonAlert, TriangleAlert } from "lucide-react";
import type { RiskLevel } from "@prisma/client";

export interface ScamView { level: RiskLevel; headline: string; reasons: string[]; advice: string; callback: boolean }

export function ScamResult({ r }: { r: ScamView }) {
  const [Icon, tone] = r.level === "HIGH" ? [OctagonAlert, "bg-sos text-white"] : r.level === "MEDIUM" ? [TriangleAlert, "bg-clay-soft text-ink"] : [CircleCheck, "bg-sage text-ink"];
  return (
    <div role="status" className={`rounded-[14px] p-5 ${tone}`}>
      <p className="flex items-center gap-2 text-xl font-bold"><Icon size={28} aria-hidden className="shrink-0" />{r.headline}</p>
      <p className="mt-1 text-sm font-bold uppercase tracking-wide">{r.level === "HIGH" ? "High risk" : r.level === "MEDIUM" ? "Medium risk" : "Low risk"}</p>
      {r.reasons.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>}
      <p className="mt-3 font-semibold">{r.advice}</p>
      {r.callback && <p className="mt-3">Our team has been asked to call you back.</p>}
      {r.level === "HIGH" && <a href="tel:1930" className="btn mt-4 bg-white text-sos">Call 1930, the cyber helpline</a>}
    </div>
  );
}
