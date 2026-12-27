import type { Metadata } from "next";
import { ActionButton } from "@/components/ActionButton";
import { SecretForm, TierPick } from "@/components/AdminBits";
import { RegionFilter } from "@/components/RegionFilter";
import { PageHead } from "@/components/bits";
import { staffPage } from "@/lib/staff";
import { CITIES, CITY_KEYS } from "@/lib/catalog";
import { db } from "@/lib/db";
import { TIERS, TIER_KEYS } from "@/lib/dispatch-rules";
import { ratingText } from "@/lib/review-rules";
import { fmtDate } from "@/lib/format";
import { readRegion, regionCities } from "@/lib/region";
import Link from "next/link";

export const metadata: Metadata = { title: "Companions" };

export default async function Page({ searchParams }: { searchParams: Promise<{ region?: string }> }) {
  await staffPage("HELPERS");
  const region = readRegion((await searchParams).region);
  const all = await db.companionProfile.findMany({ where: { city: { in: regionCities(region) } }, include: { user: true, papers: { where: { status: "WAITING" } } }, orderBy: [{ isActive: "asc" }, { createdAt: "desc" }] });
  return (
    <>
      <PageHead title="Companions" sub="No one can be assigned until all three checks are done and you approve them."><RegionFilter base="/admin/companions" current={region} /></PageHead>
      <ul className="space-y-3">
        {all.map((c) => {
          const url = `/api/admin/companions/${c.id}`;
          const checks = [["aadhaarVerified", "Photo ID", c.aadhaarVerified], ["policeVerified", "Police check", c.policeVerified], ["credentialChecked", "Qualification", c.credentialChecked]] as const;
          return (
            <li key={c.id} className="card flex flex-wrap items-center justify-between gap-4 p-4">
              <div><p className="flex flex-wrap items-center gap-2 font-semibold"><Link className="link" href={`/admin/companions/${c.id}`}>{c.user.name}</Link> <span className={`tag ${c.isActive ? "tag-teal" : "tag-clay"}`}>{c.isActive ? "Active" : "Not approved"}</span>{c.papers.length > 0 && <span className="tag tag-red">{c.papers.length} {c.papers.length === 1 ? "paper" : "papers"} to check</span>}{c.submittedAt && !c.approvedAt && <span className="tag tag-clay">New application</span>}</p><p className="text-sm">{TIERS[c.tier].name}. {c.qualification}. {CITIES[c.city].label}. Speaks {c.languages}</p><p className="text-sm text-muted">{c.completedVisits} visits{c.reviewCount > 0 && `, ${ratingText(c)}`}{c.policeVerifiedAt && `, police check ${fmtDate(c.policeVerifiedAt)}`}</p></div>
              <div className="flex min-w-0 max-w-full flex-wrap items-start gap-2">
                <TierPick id={c.id} tier={c.tier} name={c.user.name} />
                {c.penaltyFlags > 0 && <ActionButton url={url} data={{ penaltyFlags: 0 }} confirm={`Clear the missed visits for ${c.user.name}?`} className="btn bg-clay-soft">{c.penaltyFlags} missed: clear</ActionButton>}
                {checks.map(([k, l, ok]) => <ActionButton key={k + ok} url={url} data={{ [k]: !ok }} confirm={ok ? `Withdraw ${l} for ${c.user.name}? They will stop getting visits.` : undefined} className={`btn ${ok ? "bg-sage" : "btn-quiet"}`}>{l}: {ok ? "done" : "mark done"}</ActionButton>)}
                <ActionButton key={`a${c.isActive}`} url={url} data={{ isActive: !c.isActive }} className={`btn ${c.isActive ? "btn-quiet" : "btn-primary"}`}>{c.isActive ? "Pause" : "Approve"}</ActionButton>
              </div>
            </li>
          );
        })}
      </ul>
      <details className="card mt-6 p-5"><summary className="link cursor-pointer">Add an applicant</summary><div className="mt-4"><SecretForm url="/api/admin/companions" submit="Add applicant">
        <div className="grid gap-3 sm:grid-cols-2">{([["name", "Full name", "text"], ["email", "Email", "email"], ["phone", "Phone", "tel"], ["qualification", "Qualification", "text"], ["languages", "Languages", "text"]] as const).map(([n, l, t]) => <div key={n}><label className="label" htmlFor={`c-${n}`}>{l}</label><input id={`c-${n}`} name={n} type={t} className="field" required /></div>)}<div><label className="label" htmlFor="c-tier">Kind of work</label><select id="c-tier" name="tier" className="field" defaultValue="CARE_COMPANION">{TIER_KEYS.map((t) => <option key={t} value={t}>{TIERS[t].name}: {TIERS[t].check}</option>)}</select></div><div><label className="label" htmlFor="c-city">City</label><select id="c-city" name="city" className="field">{CITY_KEYS.map((c) => <option key={c} value={c}>{CITIES[c].label}</option>)}</select></div></div>
      </SecretForm></div></details>
    </>
  );
}
