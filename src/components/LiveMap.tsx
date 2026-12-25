"use client";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { call } from "@/lib/client";
import { fmtTime } from "@/lib/format";

interface Position { lat: number; lng: number; accuracy: number | null; at: string; stale: boolean }
interface Pin { move(p: Position): void; remove(): void }
const GOOGLE_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;

/* eslint-disable @typescript-eslint/no-explicit-any -- Google's script has no bundled types here */
let googleReady: Promise<any> | null = null;
const loadGoogle = () => (googleReady ??= new Promise((ok, fail) => {
  const w = window as any;
  if (w.google?.maps?.Map) return ok(w.google.maps);
  w.__p50map = () => ok(w.google.maps);
  const s = document.createElement("script");
  s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_KEY!)}&loading=async&callback=__p50map`;
  s.async = true;
  s.onerror = () => { googleReady = null; fail(new Error("map")); };
  document.head.append(s);
}));

async function drawGoogle(el: HTMLElement, p: Position): Promise<Pin> {
  const maps = await loadGoogle();
  const map = new maps.Map(el, { center: p, zoom: 15, disableDefaultUI: true, zoomControl: true });
  const m = new maps.Marker({ map, position: p });
  return { move: (q) => { m.setPosition(q); map.panTo(q); }, remove: () => m.setMap(null) };
}
async function drawOpen(el: HTMLElement, p: Position): Promise<Pin> {
  const L = (await import("leaflet")).default;
  const map = L.map(el, { scrollWheelZoom: false }).setView([p.lat, p.lng], 15);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap contributors" }).addTo(map);
  const m = L.circleMarker([p.lat, p.lng], { radius: 11, color: "#fff", weight: 3, fillColor: "#0F6A5E", fillOpacity: 1 }).addTo(map);
  return { move: (q) => { m.setLatLng([q.lat, q.lng]); map.panTo([q.lat, q.lng]); }, remove: () => map.remove() };
}

/** Where the companion is now. Google Maps when a key is set, OpenStreetMap when not. */
export function LiveMap({ id, companion, member, status }: { id: string; companion: string; member: string; status: string }) {
  const el = useRef<HTMLDivElement>(null);
  const pin = useRef<Pin | null>(null);
  const [pos, setPos] = useState<Position | null>(null);
  const [asked, setAsked] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let on = true;
    const read = async () => {
      if (document.visibilityState !== "visible") return;
      try { const r = await call<{ position: Position | null }>(`/api/bookings/${id}/location`); if (on) { setPos(r.position); setAsked(true); } } catch { /* the next try may work */ }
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
    (GOOGLE_KEY ? drawGoogle(node, pos).catch(() => drawOpen(node, pos)) : drawOpen(node, pos)).then((p) => { if (gone) p.remove(); else pin.current = p; }, () => setFailed(true));
    return () => { gone = true; pin.current?.remove(); pin.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- drawn once, then moved by the effect below
  }, [has]);
  useEffect(() => { if (pos) pin.current?.move(pos); }, [pos]);

  if (!asked) return null;
  return (
    <section className="card overflow-hidden" aria-label="Live location">
      <div className="p-5 pb-3"><h2 className="font-semibold text-muted">On the map</h2>
        {pos ? <p className="mt-1">{status === "EN_ROUTE" ? `${companion} is on the way to ${member}.` : `${companion} is with ${member}.`} <span className="text-sm text-muted">{pos.stale ? "Last seen" : "Updated"} at {fmtTime(pos.at)}{pos.accuracy ? `, within about ${Math.max(10, Math.round(pos.accuracy / 10) * 10)} m` : ""}.</span></p>
          : <p className="mt-1">{companion} is not sharing their location right now.</p>}
      </div>
      {pos && !failed && <div ref={el} className="z-0 h-72 w-full bg-mist" />}
      {pos && <p className="p-4 pt-3"><a className="link inline-flex items-center gap-1" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${pos.lat},${pos.lng}`}><MapPin size={16} aria-hidden /> Open in Google Maps</a></p>}
    </section>
  );
}
