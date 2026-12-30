import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { PageHead } from "@/components/bits";
import { CITIES, CITY_KEYS, service } from "@/lib/catalog";
import { db } from "@/lib/db";
import { ALL_AREAS, EXTRAS, FEATURE_KEYS, OPTIONAL_SERVICES, type ExtraKey, type FeatureKey } from "@/lib/features";
import { fmtDate } from "@/lib/format";
import { staffPage } from "@/lib/staff";
import { isOwner } from "@/lib/staff-rules";
import { switchesFor } from "@/lib/switches";

export const metadata: Metadata = { title: "Features" };
const isService = (k: FeatureKey): k is (typeof OPTIONAL_SERVICES)[number] => (OPTIONAL_SERVICES as readonly string[]).includes(k);

export default async function Page({ searchParams }: { searchParams: Promise<{ area?: string }> }) {
  if (!isOwner(await staffPage())) redirect("/admin");
  const asked = (await searchParams).area, area = CITY_KEYS.find((c) => c === asked) ?? null;
  const [on, everywhere, rows] = await Promise.all([switchesFor(area), switchesFor(), db.featureSwitch.findMany()]);
  const at = area ?? ALL_AREAS;
  const List = ({ title, keys }: { title: string; keys: FeatureKey[] }) => (
    <section><h2 className="mb-2 mt-6 text-lg font-semibold">{title}</h2>
      <ul className="card divide-y divide-line">{keys.map((k) => {
        const { name, what } = isService(k) ? { name: service(k).name, what: service(k).blurb } : EXTRAS[k as ExtraKey], own = rows.find((r) => r.key === k && r.area === at);
        return <li key={k} className="flex flex-wrap items-center justify-between gap-4 p-4"><div className="min-w-0 flex-1 basis-64"><p className="font-semibold">{name} <span className={`tag ${on[k] ? "tag-teal" : ""}`}>{on[k] ? "On" : "Off"}</span></p><p className="text-sm text-muted">{what}</p>
          {own ? <p className="text-sm text-muted">Set by {own.updatedBy}, {fmtDate(own.updatedAt)}.</p> : area && <p className="text-sm text-muted">Same as everywhere else ({everywhere[k] ? "on" : "off"}).</p>}</div>
          <div className="flex flex-wrap gap-2"><ActionButton url="/api/admin/features" data={{ key: k, area: at, on: !on[k] }}>{on[k] ? "Turn off" : "Turn on"}<span className="sr-only"> {name}</span></ActionButton>{own && area && <ActionButton url="/api/admin/features" data={{ key: k, area: at, on: null }} className="link min-h-11 cursor-pointer">Same as everywhere</ActionButton>}</div></li>;
      })}</ul></section>
  );
  return (
    <>
      <PageHead title="Features" sub="Start small, and turn a part on when someone is ready to look after it. Turning a part off hides it and stops it. Nothing is deleted." />
      <nav aria-label="Area" className="flex flex-wrap gap-2">{[null, ...CITY_KEYS.filter((c) => CITIES[c].launch)].map((c) => <Link key={c ?? "all"} href={c ? `/admin/features?area=${c}` : "/admin/features"} aria-current={c === area ? "page" : undefined} className={`btn ${c === area ? "btn-primary" : "btn-quiet"}`}>{c ? CITIES[c].label : "Everywhere"}</Link>)}</nav>
      <p className="mt-4 rounded-[14px] bg-sage p-4">Emergency SOS, the daily check-in, visits and complaints are always on. Doctor visits, errands and outings can always be booked.</p>
      <List title="Extra parts of the app" keys={FEATURE_KEYS.filter((k) => !isService(k))} />
      <List title="Kinds of visit" keys={[...OPTIONAL_SERVICES]} />
    </>
  );
}
