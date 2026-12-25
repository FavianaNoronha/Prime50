"use client";
import { useState } from "react";
import { fmtDate } from "@/lib/format";

export interface Series { name: string; color: string; dash?: string; values: number[] }

/** One measure per chart, so blood pressure and sugar never share an axis. Hover, tap or arrow keys show a reading. */
export function VitalsChart({ title, unit, dates, series, band, step = 10 }: { title: string; unit: string; dates: string[]; series: Series[]; band?: { from: number; to: number; label: string }; step?: number }) {
  const [at, setAt] = useState<number | null>(null);
  if (!dates.length) return null;
  const W = 520, H = 200, L = 34, R = 78, T = 14, B = 26;
  const all = series.flatMap((s) => s.values).concat(band ? [band.from, band.to] : []);
  const pad = step * 0.6, lo = Math.floor((Math.min(...all) - pad) / step) * step, hi = Math.ceil((Math.max(...all) + pad) / step) * step;
  const say = (n: number) => (step < 1 ? n.toFixed(2) : String(n));
  const t0 = new Date(dates[0]).getTime(), t1 = new Date(dates[dates.length - 1]).getTime();
  const x = (i: number) => (t1 === t0 ? (L + W - R) / 2 : L + ((new Date(dates[i]).getTime() - t0) / (t1 - t0)) * (W - L - R));
  const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const ticks = [lo, step < 1 ? (lo + hi) / 2 : Math.round((lo + hi) / 2), hi];
  const last = dates.length - 1;
  const show = at ?? last;
  const near = (clientX: number, box: DOMRect) => {
    const px = ((clientX - box.left) / box.width) * W;
    return dates.reduce((best, _d, i) => (Math.abs(x(i) - px) < Math.abs(x(best) - px) ? i : best), 0);
  };
  return (
    <figure>
      <figcaption className="mb-1 flex flex-wrap items-baseline justify-between gap-2"><span className="font-semibold">{title} <span className="text-sm font-normal text-muted">{unit}</span></span><span className="font-mono text-sm" aria-live="polite">{series.map((s) => say(s.values[show])).join("/")} on {fmtDate(dates[show])}</span></figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y" role="img" tabIndex={0} aria-label={`${title}, ${dates.length} readings from ${fmtDate(dates[0])} to ${fmtDate(dates[last])}. Latest ${series.map((s) => say(s.values[last])).join("/")} ${unit}. Use arrow keys to step through.`}
        onPointerMove={(e) => setAt(near(e.clientX, e.currentTarget.getBoundingClientRect()))} onPointerLeave={() => setAt(null)}
        onKeyDown={(e) => { if (e.key === "ArrowLeft") setAt(Math.max(0, show - 1)); if (e.key === "ArrowRight") setAt(Math.min(last, show + 1)); }}
      >
        {band && <><rect x={L} width={W - L - R} y={y(band.to)} height={y(band.from) - y(band.to)} fill="#E3EAE6" /><text x={L + 6} y={y(band.to) + 13} fontSize="11" fill="#4A5A54">{band.label}</text></>}
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#CFD9D4" /><text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#4A5A54">{say(t)}</text></g>)}
        <text x={L} y={H - 6} fontSize="11" fill="#4A5A54">{fmtDate(dates[0])}</text>
        {last > 0 && <text x={W - R} y={H - 6} textAnchor="end" fontSize="11" fill="#4A5A54">{fmtDate(dates[last])}</text>}
        <line x1={x(show)} x2={x(show)} y1={T} y2={H - B} stroke="#4A5A54" strokeWidth="1" opacity={at === null ? 0 : 1} />
        {series.map((s) => (
          <g key={s.name}>
            <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash} strokeLinejoin="round" />
            <circle cx={x(show)} cy={y(s.values[show])} r="4.5" fill={s.color} stroke="#fff" strokeWidth="2" />
            <text x={W - R + 9} y={y(s.values[last]) + 4} fontSize="12" fill="#111816">{s.name}</text>
          </g>
        ))}
      </svg>
      <details className="mt-1 text-sm"><summary className="cursor-pointer text-muted">Show as a table</summary>
        <table className="data mt-2"><thead><tr><th>Date</th>{series.map((s) => <th key={s.name}>{s.name}</th>)}</tr></thead><tbody>{dates.map((d, i) => <tr key={d}><td>{fmtDate(d)}</td>{series.map((s) => <td key={s.name} className="font-mono">{say(s.values[i])}</td>)}</tr>)}</tbody></table>
      </details>
    </figure>
  );
}
