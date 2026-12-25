import Link from "next/link";
import { REGIONS, type Region } from "@/lib/catalog";

export function RegionFilter({ base, current }: { base: string; current: Region | null }) {
  const tabs: [string, Region | null][] = [["All cities", null], ...Object.entries(REGIONS).map(([k, r]) => [r.label, k as Region] as [string, Region])];
  return <nav aria-label="City" className="flex flex-wrap gap-2">{tabs.map(([l, k]) => <Link key={l} href={k ? `${base}?region=${k}` : base} aria-current={k === current ? "page" : undefined} className={`btn ${k === current ? "btn-primary" : "btn-quiet"}`}>{l}</Link>)}</nav>;
}
