"use client";
import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

const KEY = "p50_click";
let ctx: AudioContext | undefined;
function click() {
  ctx ??= new AudioContext();
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = "triangle";
  o.frequency.setValueAtTime(420, t);
  o.frequency.exponentialRampToValueAtTime(140, t + 0.04);
  g.gain.setValueAtTime(0.07, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.07);
}

/** A soft switch sound on Easy Mode buttons. */
export function ClickSound() {
  useEffect(() => {
    const on = (e: PointerEvent) => {
      if (document.documentElement.dataset.uiMode !== "senior" || localStorage.getItem(KEY) === "off") return;
      if ((e.target as Element).closest?.(".btn, .tile")) { try { click(); } catch { /* sound is a nicety */ } }
    };
    document.addEventListener("pointerdown", on, { passive: true });
    return () => document.removeEventListener("pointerdown", on);
  }, []);
  return null;
}

export function ClickToggle() {
  const [on, setOn] = useState(true);
  useEffect(() => { setOn(localStorage.getItem(KEY) !== "off"); }, []);
  return (
    <button type="button" className="btn btn-quiet" aria-pressed={on} onClick={() => { localStorage.setItem(KEY, on ? "off" : "on"); setOn(!on); }}>
      {on ? <Volume2 size={24} aria-hidden /> : <VolumeX size={24} aria-hidden />} Button sound {on ? "on" : "off"}
    </button>
  );
}
