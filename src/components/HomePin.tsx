"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LocateFixed, MapPin, Search } from "lucide-react";
import type { City } from "@prisma/client";
import { CITIES, CITY_KEYS } from "@/lib/catalog";
import { call } from "@/lib/client";
import { AREA_AT, PILOT, placeProblem, type Point } from "@/lib/zones";
import { Dialog } from "./Dialog";
import { TEAL } from "./map-colors";
import { openMap, type MapKit } from "./map-kit";
import { ErrorNote } from "./bits";

const short = (p: Point): Point => ({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) });

/** A map with one pin. Tap it, search, use this phone's place, or move the map and press the button, which also works with a keyboard. */
export function PinPicker({ city, at, onPick, onPincode, name = "home" }: { city: City; at: Point | null; onPick: (p: Point) => void; onPincode?: (s: string) => void; name?: string }) {
  const el = useRef<HTMLDivElement>(null), kit = useRef<MapKit | null>(null), pick = useRef(onPick), session = useRef("");
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [error, setError] = useState(""), [busy, setBusy] = useState("");
  const [q, setQ] = useState(""), [found, setFound] = useState<{ simulated: boolean; found: { id: string; text: string; at?: Point }[] } | null>(null);
  useEffect(() => { pick.current = onPick; });
  useEffect(() => {
    let gone = false;
    openMap(el.current!, at ?? AREA_AT[city], at ? 17 : 14, (p) => pick.current(short(p))).then((k) => { if (gone) return k.remove(); kit.current = k; setReady(true); }, () => setFailed(true));
    return () => { gone = true; kit.current?.remove(); kit.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- drawn once, then moved by the effects below
  }, []);
  useEffect(() => { if (ready) kit.current?.pins(at ? [{ ...at, label: `The ${name}`, color: TEAL }] : []); }, [ready, at, name]);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } kit.current?.go(AREA_AT[city], 14); }, [city]);

  const put = (p: Point, zoom = 17) => { onPick(short(p)); kit.current?.go(p, zoom); };
  const search = async () => {
    if (q.trim().length < 3) return setError("Please type at least three letters.");
    session.current ||= crypto.randomUUID(); setBusy("search"); setError("");
    try { setFound(await call("/api/places", "POST", { q, city, session: session.current })); } catch (e) { setError((e as Error).message); }
    setBusy("");
  };
  const open = async (f: { id: string; at?: Point }) => {
    setError("");
    try {
      const r = f.at ? { at: f.at, pincode: null } : await call<{ at: Point; pincode: string | null }>("/api/places", "POST", { id: f.id, session: session.current });
      // A middle-of-the-area answer only moves the map. It is nobody's home.
      if (f.at) kit.current?.go(r.at, 15); else put(r.at);
      if (r.pincode) onPincode?.(r.pincode);
      session.current = ""; setFound(null);
    } catch (e) { setError((e as Error).message); }
  };
  const here = () => {
    if (!navigator.geolocation) return setError("This phone cannot say where it is. Please move the map instead.");
    setBusy("here"); setError("");
    navigator.geolocation.getCurrentPosition((g) => { setBusy(""); put({ lat: g.coords.latitude, lng: g.coords.longitude }); }, () => { setBusy(""); setError("Your phone did not share its place. Please move the map instead."); }, { enableHighAccuracy: true, timeout: 10_000 });
  };
  return (
    <div className="space-y-3">
      <div><label className="label" htmlFor="pin-q">Search for a society, building or area</label><div className="flex gap-2"><input id="pin-q" type="search" className="field min-w-0" value={q} maxLength={120} autoComplete="off" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void search(); } }} /><button type="button" className="btn btn-quiet" disabled={busy === "search"} onClick={() => void search()}><Search size={18} aria-hidden /> Search</button></div></div>
      {found && <div role="status">{found.simulated && <p className="text-sm text-muted">Building search needs Google Maps, which is not connected yet. For now this finds our areas only, so please move the map to the home.</p>}{found.found.length ? <ul className="divide-y divide-line">{found.found.map((f) => <li key={f.id}><button type="button" className="min-h-11 w-full cursor-pointer py-2 text-left font-semibold text-teal" onClick={() => void open(f)}>{f.text}</button></li>)}</ul> : <p>Nothing found. Please move the map to the {name}.</p>}</div>}
      {failed ? <p>The map did not load. You can still use the button below at the {name} itself.</p> : <div className="relative"><div ref={el} role="application" aria-label={`Map. Tap to put the pin on the ${name}`} className="z-0 h-72 w-full overflow-hidden rounded-xl bg-mist" />{!at && <MapPin size={34} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-full text-sos" />}</div>}
      <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-quiet" disabled={!ready} onClick={() => { if (kit.current) onPick(short(kit.current.centre())); }}><MapPin size={18} aria-hidden /> Put the pin in the middle</button><button type="button" className="btn btn-quiet" disabled={busy === "here"} onClick={here}><LocateFixed size={18} aria-hidden /> {busy === "here" ? "Finding you" : `I am at the ${name} now`}</button></div>
      <p role="status" className="text-sm font-semibold">{at ? `The pin is on the ${name}. Tap the map to move it.` : "No pin yet."}</p>
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

/** Outside the area we serve, people can leave a pincode and a number. That is all we keep. */
export function AreaWait({ city, pincode, text }: { city: City; pincode: string; text: string }) {
  const [state, setState] = useState<"" | "busy" | "done">(""), [error, setError] = useState(""), [pin, setPin] = useState(pincode), [phone, setPhone] = useState("");
  if (state === "done") return <p role="status" className="rounded-[14px] bg-sage p-4 font-semibold">Thank you. We will message you when we open near {pin}.</p>;
  return (
    <div role="group" aria-label="Waiting list" className="space-y-3 rounded-[14px] bg-clay-soft p-4"><p role="alert" className="font-semibold">{text}</p><p>Leave your number and we will tell you when we reach you. We keep only the pincode and the number.</p>
      <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="aw-pin">Pincode</label><input id="aw-pin" className="field" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value)} /></div><div><label className="label" htmlFor="aw-phone">Phone</label><input id="aw-phone" type="tel" className="field" value={phone} onChange={(e) => setPhone(e.target.value)} /></div></div>
      <ErrorNote>{error}</ErrorNote><button type="button" className="btn btn-primary" disabled={state === "busy"} onClick={async () => { setState("busy"); setError(""); try { await call("/api/area-wait", "POST", { city, pincode: pin, phone }); setState("done"); } catch (e) { setError((e as Error).message); setState(""); } }}>Tell me when you open here</button></div>
  );
}

/** City, address and pin for a sign-up form. The pin goes along as hidden fields. */
export function HomePlace({ prefix = "", whose = "Home" }: { prefix?: string; whose?: string }) {
  const [city, setCity] = useState<City>(CITY_KEYS[0]), [at, setAt] = useState<Point | null>(null), [pincode, setPincode] = useState(""), [open, setOpen] = useState(false);
  const must = city === PILOT.city, problem = at ? placeProblem(city, at) : null;
  return (
    <>
      <div className="sm:col-span-2"><label className="label" htmlFor={`${prefix}city`}>Area</label><select id={`${prefix}city`} name="city" className="field" value={city} onChange={(e) => setCity(e.target.value as City)}>{CITY_KEYS.map((c) => <option key={c} value={c}>{CITIES[c].label}</option>)}</select></div>
      <div><label className="label" htmlFor={`${prefix}address`}>{whose} address</label><input id={`${prefix}address`} name="address" className="field" required minLength={5} maxLength={300} /></div>
      <div><label className="label" htmlFor={`${prefix}pincode`}>Pincode</label><input id={`${prefix}pincode`} name="pincode" className="field" inputMode="numeric" pattern="[1-9][0-9]{5}" title="Six numbers" maxLength={6} value={pincode} onChange={(e) => setPincode(e.target.value)} /></div>
      <div className="space-y-3 sm:col-span-2">
        <p className="font-semibold">{must ? "Put a pin on the home" : "Put a pin on the home, if you can"}</p><p className="text-sm text-muted">It takes a companion or an ambulance to the right door. We do not follow anyone&rsquo;s phone to find it.</p>
        {must || open ? <PinPicker city={city} at={at} onPick={setAt} onPincode={setPincode} /> : <button type="button" className="btn btn-quiet" onClick={() => setOpen(true)}><MapPin size={18} aria-hidden /> Open the map</button>}
        {at && <><input type="hidden" name="lat" value={at.lat} /><input type="hidden" name="lng" value={at.lng} /></>}
        {problem?.kind === "outside" ? <AreaWait key={pincode} city={city} pincode={pincode} text={problem.text} /> : problem && <p role="alert" className="font-semibold text-sos">{problem.text}</p>}
      </div>
    </>
  );
}

function PinDialog({ title, intro, city, at, name, url, onClose, open }: { title: string; intro: string; city: City; at: Point | null; name: string; url: string; onClose: () => void; open: boolean }) {
  const router = useRouter();
  const [next, setNext] = useState(at), [pincode, setPincode] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const save = async (method: string, data?: unknown) => { setBusy(true); setError(""); try { await call(url, method, data); onClose(); router.refresh(); } catch (e) { setError((e as Error).message); } setBusy(false); };
  return (
    <Dialog open={open} onClose={onClose} title={title}>{open && <div className="space-y-4"><p>{intro}</p><PinPicker city={city} at={next} onPick={setNext} onPincode={setPincode} name={name} /><ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-primary" disabled={busy || !next} onClick={() => void save("PATCH", { ...next, ...(name === "home" && /^[1-9]\d{5}$/.test(pincode) && { pincode }) })}>Save the pin</button>{at && <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void save("DELETE")}>Remove it</button>}</div></div>}</Dialog>
  );
}

export function HomePinCard({ parentId, name, city, at, by, on }: { parentId: string; name: string; city: City; at: Point | null; by: string | null; on: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {at ? <div className="text-sm"><p className="flex gap-2"><MapPin size={19} className="shrink-0 text-teal" aria-hidden /> Home pin set by {by} on {on}.</p><button type="button" className="link mt-1 min-h-11 cursor-pointer text-sm" onClick={() => setOpen(true)}>Move or remove it</button></div>
        : <div className="card p-4"><p className="flex gap-2 font-semibold"><MapPin size={20} className="shrink-0 text-teal" aria-hidden /> Put {name}&rsquo;s home on the map</p><p className="mt-1 text-sm">In an emergency our desk can then see the nearest hospitals and helpers at once.</p><button type="button" className="btn btn-quiet mt-3" onClick={() => setOpen(true)}>Add the home pin</button></div>}
      <PinDialog open={open} onClose={() => setOpen(false)} title={`${name}'s home`} intro="Put the pin on the gate or the block entrance. We use it for visits, travel times and SOS, and nothing else." city={city} at={at} name="home" url={`/api/parents/${parentId}/pin`} />
    </>
  );
}

export function StartPlace({ city, at }: { city: City; at: Point | null }) {
  const [open, setOpen] = useState(false);
  return <><p className="mb-3 font-semibold">{at ? "Your rough starting place is saved." : "Not set yet, so we cannot tell how near you are."}</p><button type="button" className="btn btn-quiet" onClick={() => setOpen(true)}>{at ? "Change it" : "Set it on the map"}</button><PinDialog open={open} onClose={() => setOpen(false)} title="Where you set out from" intro="Put the pin near your home or hostel. It does not have to be exact." city={city} at={at} name="starting place" url="/api/helper/start-place" /></>;
}
