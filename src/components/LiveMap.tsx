"use client";
import { useEffect, useRef, useState } from "react";
import { MapPin, Navigation } from "lucide-react";
import { call } from "@/lib/client";
import { fmtDateTime, fmtTime } from "@/lib/format";
import { mapLink, type Point } from "@/lib/zones";
import { RED, TEAL } from "./map-colors";
import { openMap, type MapKit } from "./map-kit";

interface Position extends Point { accuracy: number | null; at: string; stale: boolean }
export interface LiveVisit { id: string; status: string; companion: string }
/** The member's home, and the companion while they share their place. With neither, it shows the area. */
export function LiveMap({ visit, member, home, area, tall = false }: { visit: LiveVisit | null; member: string; home: Point | null; area: Point; tall?: boolean }) {
  const el = useRef<HTMLDivElement>(null), kit = useRef<MapKit | null>(null), shown = useRef("");
  const [pos, setPos] = useState<Position | null>(null), [toHome, setToHome] = useState<{ min: number; live: boolean } | null>(null);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
  const id = visit?.id, status = visit?.status, who = visit?.companion ?? "Your companion";

  useEffect(() => {
    if (!id) { setPos(null); setToHome(null); return; }
    let on = true;
    const read = async () => {
      if (document.visibilityState !== "visible") return;
      try { const r = await call<{ position: Position | null; toHome: { min: number; live: boolean } | null }>(`/api/bookings/${id}/location`); if (on) { setPos(r.position); setToHome(r.toHome); } } catch { /* the next try may work */ }
    };
    void read();
    const t = setInterval(() => void read(), 10_000);
    return () => { on = false; clearInterval(t); };
  }, [id, status]);

  useEffect(() => {
    let gone = false;
    openMap(el.current!, home ?? area, home ? 15 : 12).then((k) => { if (gone) return k.remove(); kit.current = k; setReady(true); }, () => setFailed(true));
    return () => { gone = true; kit.current?.remove(); kit.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- drawn once, then changed by the effect below
  }, []);
  const pins = JSON.stringify([...(home ? [{ ...home, label: `${member}'s home`, color: RED }] : []), ...(pos ? [{ lat: pos.lat, lng: pos.lng, label: who, color: TEAL }] : [])]);
  useEffect(() => {
    if (!ready) return;
    const list = JSON.parse(pins) as (Point & { label: string; color: string })[], names = list.map((p) => p.label).join();
    kit.current?.pins(list);
    // Zooms only when somebody appears or leaves, so it does not jump while a person is looking around the map.
    if (list.length && names !== shown.current) kit.current?.fit(list);
    shown.current = names;
  }, [ready, pins]);

  return (
    <section className="card overflow-hidden" aria-label="Live location">
      <div className="p-5 pb-3"><h2 className="font-semibold text-muted">On the map</h2>
        {!visit ? <p className="mt-1">Nobody is on the way right now. When a companion sets out and shares their location, you see them here.</p>
          : pos ? <p className="mt-1">{status === "EN_ROUTE" ? `${who} is on the way to ${member}.` : `${who} is with ${member}.`} <span className="text-sm text-muted">{pos.stale ? `Last seen ${fmtDateTime(pos.at)}` : `Updated at ${fmtTime(pos.at)}`}{pos.accuracy ? `, within about ${Math.max(10, Math.round(pos.accuracy / 10) * 10)} m` : ""}.</span></p>
          : <p className="mt-1">{who} is not sharing their location right now.</p>}
        {pos && toHome && !pos.stale && <p className="mt-1 text-lg font-semibold">{toHome.live ? `About ${toHome.min} minutes from home, with traffic` : `Roughly ${toHome.min} minutes from home, not counting traffic`}</p>}
      </div>
      {failed ? <p className="px-5 pb-3">The map did not load. Please try again in a minute.</p> : <div ref={el} role="application" aria-label={`Map of ${member}'s home and companion`} className={`z-0 w-full bg-mist ${tall ? "h-[26rem]" : "h-72"}`} />}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 p-4 pt-3 text-sm">
        {home ? <span className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full" style={{ background: RED }} /> {member}&rsquo;s home</span> : <span>There is no home pin for {member} yet, so this shows the area.</span>}
        {pos && <span className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full" style={{ background: TEAL }} /> {who}</span>}
        {(pos ?? home) && <a className="link inline-flex items-center gap-1" target="_blank" rel="noreferrer" href={mapLink((pos ?? home)!)}>{pos ? <Navigation size={16} aria-hidden /> : <MapPin size={16} aria-hidden />} Open in Google Maps</a>}
      </div>
    </section>
  );
}
