"use client";
import "leaflet/dist/leaflet.css";
import type { Point } from "@/lib/zones";

export interface MapPin extends Point { label: string; color: string }
/** The same few actions on either map. Google Maps when a key is set, OpenStreetMap when not. */
export interface MapKit { pins(list: MapPin[]): void; centre(): Point; go(p: Point, zoom?: number): void; fit(list: Point[]): void; remove(): void }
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

async function onGoogle(el: HTMLElement, at: Point, zoom: number, tap?: (p: Point) => void): Promise<MapKit> {
  const maps = await loadGoogle();
  const map = new maps.Map(el, { center: at, zoom, disableDefaultUI: true, zoomControl: true, clickableIcons: false });
  let shown: any[] = [];
  if (tap) map.addListener("click", (e: any) => tap({ lat: e.latLng.lat(), lng: e.latLng.lng() }));
  const clear = () => { for (const m of shown) m.setMap(null); shown = []; };
  return {
    pins: (list) => { clear(); shown = list.map((p) => new maps.Marker({ map, position: { lat: p.lat, lng: p.lng }, title: p.label, icon: { path: maps.SymbolPath.CIRCLE, scale: 10, fillColor: p.color, fillOpacity: 1, strokeColor: "#fff", strokeWeight: 3 } })); },
    centre: () => ({ lat: map.getCenter().lat(), lng: map.getCenter().lng() }),
    go: (p, z) => { map.panTo({ lat: p.lat, lng: p.lng }); if (z) map.setZoom(z); },
    fit: (list) => { if (list.length === 1) { map.setCenter({ lat: list[0].lat, lng: list[0].lng }); map.setZoom(15); return; } const b = new maps.LatLngBounds(); for (const p of list) b.extend({ lat: p.lat, lng: p.lng }); map.fitBounds(b, 40); },
    remove: clear,
  };
}
async function onOpen(el: HTMLElement, at: Point, zoom: number, tap?: (p: Point) => void): Promise<MapKit> {
  const L = (await import("leaflet")).default;
  const map = L.map(el, { scrollWheelZoom: false }).setView([at.lat, at.lng], zoom);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap contributors" }).addTo(map);
  const layer = L.layerGroup().addTo(map);
  if (tap) map.on("click", (e) => tap({ lat: e.latlng.lat, lng: e.latlng.lng }));
  return {
    // The label goes in as text, never as HTML, because it can hold a name somebody typed.
    pins: (list) => { layer.clearLayers(); for (const p of list) { const t = document.createElement("span"); t.textContent = p.label; L.circleMarker([p.lat, p.lng], { radius: 11, color: "#fff", weight: 3, fillColor: p.color, fillOpacity: 1 }).bindTooltip(t).addTo(layer); } },
    centre: () => { const c = map.getCenter(); return { lat: c.lat, lng: c.lng }; },
    go: (p, z) => map.setView([p.lat, p.lng], z ?? map.getZoom()),
    fit: (list) => map.fitBounds(list.map((p) => [p.lat, p.lng] as [number, number]), { padding: [36, 36], maxZoom: 15 }),
    remove: () => map.remove(),
  };
}
/** A map drawn while hidden, such as behind Easy Mode, comes out blank. So it waits until it can be seen. */
const visible = (el: HTMLElement) => new Promise<void>((ok) => { const w = new ResizeObserver(() => { if (el.clientWidth) { w.disconnect(); ok(); } }); w.observe(el); });
export const openMap = async (el: HTMLElement, at: Point, zoom: number, tap?: (p: Point) => void) => { await visible(el); return draw(el, at, zoom, tap); };
const draw = (el: HTMLElement, at: Point, zoom: number, tap?: (p: Point) => void) => (GOOGLE_KEY ? onGoogle(el, at, zoom, tap).catch(() => onOpen(el, at, zoom, tap)) : onOpen(el, at, zoom, tap));
