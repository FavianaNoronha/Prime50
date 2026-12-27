import type { Metadata } from "next";
import { HomePinCard } from "@/components/HomePin";
import { LiveMap } from "@/components/LiveMap";
import { LiveRefresh } from "@/components/LiveRefresh";
import { LocationConsent } from "@/components/LocationConsent";
import { EasyBar } from "@/components/MemberShell";
import { PageHead } from "@/components/bits";
import { firstName, fmtDate } from "@/lib/format";
import { liveVisit, withParent } from "@/lib/member";
import { AREA_AT, pointOf } from "@/lib/zones";

export const metadata: Metadata = { title: "Map" };

export default async function Page() {
  const { user, parent } = await withParent();
  const name = firstName(parent.fullName);
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-28">
      <LiveRefresh />
      <EasyBar user={user} parent={parent} />
      <PageHead title="Map" sub={`${name}'s home, and the companion on the way.`} />
      <div className="space-y-6">
        <LiveMap key={parent.id} tall visit={await liveVisit(parent.id)} member={name} home={pointOf(parent)} area={AREA_AT[parent.city]} />
        <div className="grid items-start gap-6 md:grid-cols-2">
          <HomePinCard key={`pin-${parent.id}`} parentId={parent.id} name={name} city={parent.city} at={pointOf(parent)} by={parent.pinnedBy} on={parent.pinnedAt ? fmtDate(parent.pinnedAt) : null} />
          <LocationConsent parentId={parent.id} name={name} by={parent.liveLocationBy} at={parent.liveLocationAt ? fmtDate(parent.liveLocationAt) : null} />
        </div>
        <p className="text-sm text-muted">A companion shares their location only on the way and during a visit, and can stop at any time. We keep the latest place only and delete it when the visit ends.</p>
      </div>
    </div>
  );
}
