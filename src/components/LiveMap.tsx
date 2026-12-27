"use client";
import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { call } from "@/lib/client";
import { fmtTime } from "@/lib/format";
import { TEAL } from "./map-colors";
import { openMap, type MapKit } from "./map-kit";

interface Position { lat: number; lng: number; accuracy: number | null; at: string; stale: boolean }
/** Where the companion is now. Google Maps when a key is set, OpenStreetMap when not. */
export function LiveMap({ id, companion, member, status }: { id: string; companion: string; member: string; status: string }) {
  const el = useRef<HTMLDivElement>(null);
  const pin = useRef<MapKit | null>(null);
  const [pos, setPos] = useState<Position | null>(null);
  const [toHome, setToHome] = useState<{ min: number; live: boolean } | null>(null);
  const [asked, setAsked] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let on = true;
    const read = async () => {
      if (document.visibilityState !== "visible") return;
      try { const r = await call<{ position: Position | null; toHome: { min: number; live: boolean } | null }>(`/api/bookings/${id}/location`); if (on) { setPos(r.position); setToHome(r.toHome); setAsked(true); } } catch { /* the next try may work */ }
    };
    void read();
    const t = setInterval(() => void read(), 10_000);
    return () => { on = false; clearInterval(t); };
  }, [id, status]);

  const has = !!pos;
  useEffect(() => {
    if (!has || !el.current || !pos) return;
    let gone = false;
    const node = el.current;
    openMap(node, pos, 15).then((p) => { if (gone) return p.remove(); pin.current = p; p.pins([{ ...pos, label: companion, color: TEAL }]); }, () => setFailed(true));
    return () => { gone = true; pin.current?.remove(); pin.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- drawn once, then moved by the effect below
  }, [has]);
  useEffect(() => { if (pos) { pin.current?.pins([{ ...pos, label: companion, color: TEAL }]); pin.current?.go(pos); } }, [pos, companion]);

  if (!asked) return null;
  return (
    <section className="card overflow-hidden" aria-label="Live location">
      <div className="p-5 pb-3"><h2 className="font-semibold text-muted">On the map</h2>
        {pos ? <p className="mt-1">{status === "EN_ROUTE" ? `${companion} is on the way to ${member}.` : `${companion} is with ${member}.`} <span className="text-sm text-muted">{pos.stale ? "Last seen" : "Updated"} at {fmtTime(pos.at)}{pos.accuracy ? `, within about ${Math.max(10, Math.round(pos.accuracy / 10) * 10)} m` : ""}.</span></p>
          : <p className="mt-1">{companion} is not sharing their location right now.</p>}
        {pos && toHome && !pos.stale && <p className="mt-1 text-lg font-semibold">{toHome.live ? `About ${toHome.min} minutes from home, with traffic` : `Roughly ${toHome.min} minutes from home, not counting traffic`}</p>}
      </div>
      {pos && !failed && <div ref={el} className="z-0 h-72 w-full bg-mist" />}
      {pos && <p className="p-4 pt-3"><a className="link inline-flex items-center gap-1" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${pos.lat},${pos.lng}`}><MapPin size={16} aria-hidden /> Open in Google Maps</a></p>}
    </section>
  );
}
