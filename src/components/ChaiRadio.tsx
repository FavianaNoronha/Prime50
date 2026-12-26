"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Coffee, Radio, Square } from "lucide-react";
import { fmtTime } from "@/lib/format";
import { sendOrKeep } from "@/lib/outbox";
import { call } from "@/lib/client";
import { hush, speak } from "./useVoice";

export interface ChaiProps {
  parentId: string;
  done: { at: string; mood: string | null } | null;
  lines: string[];
  weather: boolean;
  note: { id: string; from: string; text: string | null; audioUrl: string | null } | null;
}
const MOODS = ["Feeling good", "A bit tired", "Please call me"];

/** Morning Chai & Radio: a short bulletin, and one brass button that tells the family all is well. */
export function ChaiRadio({ parentId, done, lines, weather, note }: ChaiProps) {
  const router = useRouter();
  const [tap, setTap] = useState<ChaiProps["done"]>(done);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const audio = useRef<HTMLAudioElement>(null);
  const on = useRef(false); // stopping the voice also fires its "finished" event
  useEffect(() => { if (done) setTap(done); }, [done]);
  useEffect(() => () => { hush(); }, []);

  const send = async (mood?: string) => {
    const before = tap;
    setTap({ at: tap?.at ?? new Date().toISOString(), mood: mood ?? tap?.mood ?? null });
    setError("");
    try {
      if ((await sendOrKeep("/api/chai-checkin", "POST", { parentId, ...(mood && { moodNote: mood }) })) === "sent") router.refresh();
    } catch (e) { setTap(before); setError((e as Error).message); }
  };
  const heard = () => { if (note) void call(`/api/yaadein/replies/${note.id}/heard`, "PATCH").catch(() => {}); };
  const stop = () => { on.current = false; hush(); audio.current?.pause(); setPlaying(false); };
  const play = () => {
    setPlaying(true);
    on.current = true;
    speak([...lines, note ? (note.audioUrl ? `Here is a message from ${note.from}.` : `${note.from} says: ${note.text}`) : ""].filter(Boolean).join(" "), "en-IN", () => {
      if (!on.current) return;
      if (note?.audioUrl && audio.current) audio.current.play().then(heard).catch(() => setPlaying(false));
      else { heard(); setPlaying(false); }
    });
  };

  return (
    <section aria-label="Morning Chai and Radio" className="radio">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[26px] font-bold leading-tight">Morning Chai &amp; Radio</h2>
        <span aria-hidden className="flex gap-1.5">{[0, 1, 2].map((i) => <span key={i} className={`size-3 rounded-full border-2 border-ink ${playing ? "bg-sos" : "bg-brass"}`} />)}</span>
      </div>
      <div aria-hidden className="radio-dial"><i /><span>88</span><span>94</span><span>100</span><span>106</span></div>
      {error && <p role="alert" className="mt-3 font-bold text-sos">{error}</p>}
      {tap ? (
        <div className="mt-3 rounded-xl border-2 border-teal bg-white p-4" role="status">
          <p className="flex items-center gap-3 text-[24px] font-bold text-teal"><Coffee size={34} aria-hidden /> Your family knows</p>
          <p>You checked in at {fmtTime(tap.at)}.{tap.mood && ` “${tap.mood}”`}</p>
          {!tap.mood && <><p className="mb-2 mt-3">How is the morning?</p><div className="grid gap-2 sm:grid-cols-3">{MOODS.map((m) => <button key={m} type="button" className="btn btn-quiet" onClick={() => void send(m)}>{m}</button>)}</div></>}
        </div>
      ) : (
        <button type="button" className="btn btn-brass mt-3 min-h-[92px] w-full text-[25px]" onClick={() => void send()}>Having My Chai — All Good ☕</button>
      )}
      <div className="mt-3 space-y-1 rounded-xl border-2 border-ink bg-white p-4">
        {lines.map((l) => <p key={l}>{l}</p>)}
        {note && <p className="font-bold">{note.from} left you a message{note.text && !note.audioUrl ? `: “${note.text}”` : "."}</p>}
        {weather && <p className="text-sm">Weather from <a className="underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a></p>}
      </div>
      {note?.audioUrl && <audio ref={audio} src={note.audioUrl} onEnded={() => setPlaying(false)} preload="none" />}
      <button type="button" className="btn btn-quiet mt-3 w-full text-[22px]" onClick={playing ? stop : play}>{playing ? <Square size={24} aria-hidden /> : <Radio size={28} aria-hidden />} {playing ? "Stop" : "Listen to this morning"}</button>
    </section>
  );
}
