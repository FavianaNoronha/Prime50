"use client";
import { BRAND } from "@/lib/catalog";
import { canListenInApp, canSpeakInApp, hushInApp, inApp, listenInApp, speakInApp } from "@/lib/native";
import { useCallback, useEffect, useRef, useState } from "react";

// Minimal typing for the browser speech API, which TypeScript does not ship.
export interface Recognition {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  start(): void; stop(): void; abort(): void;
}
export type Ctor = new () => Recognition;

/** Konkani and Tulu are not supported by any browser speech engine, so those speakers are offered the nearest choices. */
export const VOICE_LANGS = [["en-IN", "English"], ["hi-IN", "हिन्दी"], ["kn-IN", "ಕನ್ನಡ"], ["te-IN", "తెలుగు"], ["mr-IN", "मराठी"]] as const;

export function useVoice(lang: string, onFinal: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [error, setError] = useState("");
  const rec = useRef<Recognition | null>(null);
  const cb = useRef(onFinal);
  cb.current = onFinal;

  const stopApp = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (inApp()) { void canListenInApp().then(setSupported); return () => { stopApp.current?.(); hush(); }; }
    const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
    setSupported(!!(w.SpeechRecognition ?? w.webkitSpeechRecognition));
    return () => { rec.current?.abort(); hush(); };
  }, []);

  const start = useCallback(() => {
    if (inApp()) {
      hush(); setError(""); setHeard(""); setListening(true);
      listenInApp(lang, setHeard, (text) => {
        stopApp.current = null; setListening(false); setHeard("");
        if (text.trim()) cb.current(text.trim()); else setError("I did not hear anything. Tap and try again.");
      }).then((stop) => { stopApp.current = stop; }, (e: Error) => { setListening(false); setError(e.message === "not-allowed" ? `The microphone is blocked. Allow it for ${BRAND} in your phone's settings, or type instead.` : "I could not listen just now. Please type instead."); });
      return;
    }
    const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
    const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!C) return setError("This browser cannot listen. Please type instead.");
    hush();
    const r = new C();
    let text = "";
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => {
      text = Array.from(e.results).map((x) => x[0].transcript).join(" ");
      setHeard(text);
    };
    r.onerror = (e) => setError(e.error === "not-allowed" ? "The microphone is blocked. Allow it in your browser settings, or type instead." : e.error === "no-speech" ? "I did not hear anything. Tap and try again." : "I could not listen just now. Please type instead.");
    r.onend = () => { setListening(false); setHeard(""); if (text.trim()) cb.current(text.trim()); };
    setError("");
    setHeard("");
    rec.current = r;
    r.start();
    setListening(true);
  }, [lang]);
  const stop = useCallback(() => { stopApp.current?.(); rec.current?.stop(); }, []);
  return { supported, listening, heard, error, start, stop };
}

/** Stops whatever is being read aloud. */
export function hush() {
  if (typeof window === "undefined") return;
  if (inApp()) hushInApp();
  window.speechSynthesis?.cancel();
}

export function speak(text: string, lang = "en-IN", then?: () => void) {
  const easy = typeof document !== "undefined" && document.documentElement.dataset.uiMode === "senior";
  const rate = easy ? 0.82 : 0.92, pitch = easy ? 0.95 : 1; // slower and a little lower in Easy Mode
  if (typeof window !== "undefined" && inApp()) return void speakInApp(text, lang, rate, pitch, then);
  if (typeof window === "undefined" || !window.speechSynthesis) return then?.();
  window.speechSynthesis.cancel();
  // One sentence at a time: some browsers go silent in the middle of a long text.
  const parts = text.match(/[^.!?।]+[.!?।]*\s*/g) ?? [text];
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-") === lang);
  parts.forEach((part, i) => {
    const u = new SpeechSynthesisUtterance(part);
    u.lang = lang;
    if (voice) u.voice = voice;
    u.rate = rate;
    u.pitch = pitch;
    if (then && i === parts.length - 1) {
      u.onend = () => then();
      u.onerror = (e) => { if (e.error !== "canceled" && e.error !== "interrupted") then(); };
    }
    window.speechSynthesis.speak(u);
  });
}

/** Whether this phone or computer has a voice for the language. Without one it would stay silent or read nonsense. */
export async function canSpeak(lang: string) {
  if (inApp()) return canSpeakInApp(lang);
  if (!window.speechSynthesis) return false;
  let voices = window.speechSynthesis.getVoices();
  for (let i = 0; !voices.length && i < 10; i++) { await new Promise((r) => setTimeout(r, 100)); voices = window.speechSynthesis.getVoices(); }
  return !voices.length || voices.some((v) => v.lang.slice(0, 2) === lang.slice(0, 2));
}

