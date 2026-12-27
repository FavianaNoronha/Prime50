"use client";
import { useEffect, useRef, useState } from "react";
import { openMap, type MapKit, type MapPin } from "./map-kit";

/** Several pins at once. The page behind it refreshes every few seconds, and the map changes only when a pin does. */
export function PinsMap({ pins, label }: { pins: MapPin[]; label: string }) {
  const el = useRef<HTMLDivElement>(null), kit = useRef<MapKit | null>(null);
  const shown = useRef("");
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
  const same = JSON.stringify(pins);
  useEffect(() => {
    let gone = false;
    openMap(el.current!, pins[0], 14).then((k) => { if (gone) return k.remove(); kit.current = k; setReady(true); }, () => setFailed(true));
    return () => { gone = true; kit.current?.remove(); kit.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- drawn once, then changed by the effect below
  }, []);
  useEffect(() => { if (!ready) return; const list = JSON.parse(same) as MapPin[]; kit.current?.pins(list); const names = list.map((p) => p.label).join(); if (names !== shown.current) kit.current?.fit(list); shown.current = names; }, [ready, same]);
  return failed ? <p className="text-sm">The map did not load. The list below still works.</p> : <div ref={el} role="img" aria-label={label} className="z-0 h-64 w-full overflow-hidden rounded-xl bg-mist" />;
}
