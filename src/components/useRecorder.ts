"use client";
import { hush } from "./useVoice";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Ctor, Recognition } from "./useVoice";

const GAP = 0.25; // seconds of quiet that count as a pause between words

/** Listens to loudness only, to time the pauses between words. No sound is kept or sent by this. */
export function startMeter(stream: MediaStream) {
  const ctx = new AudioContext();
  const node = ctx.createAnalyser();
  node.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(node);
  const buf = new Float32Array(node.fftSize);
  const began = performance.now();
  const pauses: number[] = [];
  let floor = 0.01, spokeAt = 0, level = 0;
  const t = setInterval(() => {
    node.getFloatTimeDomainData(buf);
    level = Math.sqrt(buf.reduce((n, x) => n + x * x, 0) / buf.length);
    floor = level < floor ? level : floor * 1.002; // follows the room's own noise
    if (level < Math.max(0.012, floor * 2.5)) return;
    const now = performance.now();
    const quiet = (now - spokeAt) / 1000;
    if (spokeAt && quiet >= GAP) pauses.push(quiet);
    spokeAt = now;
  }, 40);
  let result: { seconds: number; avgPauseSec: number } | null = null;
  return {
    level: () => level,
    stop: () => {
      if (result) return result;
      clearInterval(t);
      void ctx.close();
      return (result = { seconds: (performance.now() - began) / 1000, avgPauseSec: pauses.length ? pauses.reduce((a, b) => a + b, 0) / pauses.length : 0 });
    },
  };
}

const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];
export interface Clip { blob: Blob; url: string; transcript: string; seconds: number; avgPauseSec: number }
const MAX_SECONDS = 300;

/** Records a voice clip and, where the browser can, writes down the words at the same time. */
export function useRecorder(speechLang: string) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [heard, setHeard] = useState("");
  const [clip, setClip] = useState<Clip | null>(null);
  const [error, setError] = useState("");
  const stopRef = useRef<(() => void) | null>(null);
  const urlRef = useRef("");

  const reset = useCallback(() => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); urlRef.current = ""; setClip(null); setHeard(""); setSeconds(0); }, []);
  useEffect(() => () => { stopRef.current?.(); if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  const start = useCallback(async () => {
    setError("");
    reset();
    hush();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setError("This phone cannot record here. Please write it instead.");
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return setError("The microphone is blocked. Allow it in your browser settings, or write it instead."); }
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 32_000 });
    const meter = startMeter(stream);
    const parts: Blob[] = [];
    let live = true, done = "", now = "";

    const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
    const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    let sr: Recognition | null = null;
    if (C && speechLang) {
      sr = new C();
      sr.lang = speechLang;
      sr.interimResults = true;
      sr.continuous = true;
      sr.onresult = (e) => { now = Array.from(e.results).map((x) => x[0].transcript).join(" "); setHeard(`${done} ${now}`.trim()); };
      let failed = false;
      sr.onerror = (e) => { if (e.error !== "no-speech") failed = true; }; // the voice is still recorded
      sr.onend = () => { done = `${done} ${now}`.trim(); now = ""; if (live && !failed) { try { sr?.start(); } catch { /* already running */ } } };
      try { sr.start(); } catch { sr = null; }
    }

    const tick = setInterval(() => setSeconds((s) => { if (s + 1 >= MAX_SECONDS) stopRef.current?.(); return s + 1; }), 1000);
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const m = meter.stop();
      // Give the browser a moment to hand over the last words.
      setTimeout(() => {
        const blob = new Blob(parts, { type: rec.mimeType });
        urlRef.current = URL.createObjectURL(blob);
        setClip({ blob, url: urlRef.current, transcript: `${done} ${now}`.trim(), ...m });
        setRecording(false);
      }, sr ? 700 : 0);
    };
    stopRef.current = () => { stopRef.current = null; live = false; clearInterval(tick); sr?.stop(); if (rec.state !== "inactive") rec.stop(); };
    rec.start(1000);
    setRecording(true);
  }, [reset, speechLang]);

  return { recording, seconds, heard, clip, error, start, stop: () => stopRef.current?.(), reset };
}
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const clipFile = (c: Clip) => new File([c.blob], `clip.${c.blob.type.includes("mp4") ? "m4a" : c.blob.type.includes("ogg") ? "ogg" : "webm"}`, { type: c.blob.type });
