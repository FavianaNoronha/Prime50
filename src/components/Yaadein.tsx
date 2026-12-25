"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Mic, Send, Square, Trash2 } from "lucide-react";
import { call } from "@/lib/client";
import { fmtDate } from "@/lib/format";
import { YAADEIN_LANGS } from "@/lib/yaadein";
import { ErrorNote } from "./bits";
import { speak } from "./useVoice";
import { clipFile, clock, useRecorder, type Clip } from "./useRecorder";

function form(data: unknown, files: Record<string, File | null | undefined>) {
  const f = new FormData();
  f.set("data", JSON.stringify(data));
  for (const [k, v] of Object.entries(files)) if (v) f.set(k, v);
  return f;
}

/** The weekly memory recorder: one question, one large red button. */
export function YaadeinRecorder({ parentId, prompt, canTranslate }: { parentId: string; prompt: string; canTranslate: boolean }) {
  const router = useRouter();
  const [lang, setLang] = useState<string>("English");
  const l = YAADEIN_LANGS.find((x) => x.name === lang)!;
  const rec = useRecorder(l.speech);
  const [words, setWords] = useState("");
  const [english, setEnglish] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [writing, setWriting] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");
  const { clip } = rec;
  useEffect(() => { if (clip) setWords(clip.transcript); }, [clip]);

  const again = () => { rec.reset(); setWords(""); setEnglish(""); setPhoto(null); setWriting(false); setState("idle"); };
  const send = async () => {
    setState("busy");
    setError("");
    try {
      await call("/api/yaadein", "POST", form(
        { parentId, promptText: prompt, language: lang, transcript: words, transcriptEn: english || undefined, seconds: clip?.seconds ?? 0, avgPauseSec: clip?.avgPauseSec ?? 0 },
        { audio: clip && clipFile(clip), photo },
      ));
      setState("sent");
      router.refresh();
    } catch (e) { setError((e as Error).message); setState("idle"); }
  };

  if (state === "sent") return <div className="card space-y-4 p-5" role="status"><p className="text-2xl font-bold">Your postcard has been sent</p><p>Your family can listen to it now.</p><button type="button" className="btn btn-quiet" onClick={again}>Tell another one</button></div>;
  const ready = clip || writing;
  return (
    <div className="space-y-5">
      <blockquote className="postcard"><p className="text-sm font-semibold text-muted">This week&rsquo;s question</p><p className="display mt-1 text-3xl">{prompt}</p></blockquote>
      {!ready && (
        <>
          <fieldset disabled={rec.recording}><legend className="label">I will speak in</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{YAADEIN_LANGS.map((x) => <button key={x.name} type="button" aria-pressed={lang === x.name} aria-label={x.name} className={`btn ${lang === x.name ? "btn-primary" : "btn-quiet"}`} onClick={() => setLang(x.name)}>{x.label}</button>)}</div>
          </fieldset>
          <div className="flex flex-col items-center gap-3">
            <button type="button" aria-label={rec.recording ? "Stop recording" : "Record my memory"} onClick={() => void (rec.recording ? rec.stop() : rec.start())} className="btn btn-sos !flex size-48 flex-col !rounded-full text-[24px] shadow-lg">
              {rec.recording ? <Square size={56} fill="currentColor" aria-hidden /> : <Mic size={64} aria-hidden />}{rec.recording ? "Stop" : "Record"}
            </button>
            <p aria-live="polite" className="text-center">{rec.recording ? <span className="font-mono text-2xl">{clock(rec.seconds)}</span> : "Tap, then speak as if we were sitting together."}</p>
            {rec.recording && rec.heard && <p className="max-w-prose text-center text-muted">{rec.heard}</p>}
          </div>
          <ErrorNote>{rec.error}</ErrorNote>
          {!rec.recording && <button type="button" className="btn btn-quiet w-full" onClick={() => setWriting(true)}>I would rather write it</button>}
        </>
      )}
      {ready && (
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          {clip && <div><p className="label">Your voice</p><audio controls src={clip.url} className="w-full" /></div>}
          <div>
            <label className="label" htmlFor="y-words">{clip ? "What we heard. You can correct it." : "Write your memory"}</label>
            <textarea id="y-words" className="field" rows={5} value={words} onChange={(e) => setWords(e.target.value)} required={!clip} placeholder={clip ? "We could not write this one down. Your voice is saved, and you can add the words here." : ""} />
          </div>
          {lang !== "English" && !canTranslate && <div><label className="label" htmlFor="y-en">A line in English for the grandchildren (optional)</label><textarea id="y-en" className="field" rows={2} value={english} onChange={(e) => setEnglish(e.target.value)} /></div>}
          <div><label className="label" htmlFor="y-photo">Add an old photo (optional)</label><input id="y-photo" type="file" accept="image/jpeg,image/png,image/webp" className="field" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></div>
          <ErrorNote>{error}</ErrorNote>
          <button className="btn btn-primary min-h-[76px] w-full text-xl" disabled={state === "busy"}><Send size={26} aria-hidden /> {state === "busy" ? "Sending" : "Send to my family"}</button>
          <button type="button" className="btn btn-quiet w-full" onClick={again}>Start again</button>
        </form>
      )}
    </div>
  );
}

export interface PostcardView {
  id: string; prompt: string; language: string; audioUrl: string | null; original: string; english: string | null; photoUrl: string | null; at: string;
  replies: { id: string; from: string; text: string | null; audioUrl: string | null; at: string }[];
}

export function Postcard({ c, name, canTranslate }: { c: PostcardView; name: string; canTranslate: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const code = YAADEIN_LANGS.find((x) => x.name === c.language)?.speech || "en-IN";
  return (
    <article className="postcard text-[#1c1712]" aria-label={c.prompt}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {c.photoUrl ? <img src={c.photoUrl} alt={`Photo sent with “${c.prompt}”`} className="aspect-[4/3] w-full rounded-sm object-cover" /> : <Cassette />}
      <h2 className="display mt-4 text-3xl">{c.prompt}</h2>
      <p className="text-sm text-[#5a4a35]">{name}, {fmtDate(c.at)}. Told in {c.language}.</p>
      {c.audioUrl ? <audio controls preload="none" src={c.audioUrl} className="mt-3 w-full" aria-label={`${name}'s voice`} />
        : c.original && <button type="button" className="btn btn-quiet mt-3" onClick={() => speak(c.original, code)}>Read it aloud</button>}
      {!c.audioUrl && <p className="mt-2 text-sm text-[#5a4a35]">This one was written, so there is no recording.</p>}
      {c.english ? <p className="mt-3 text-lg leading-relaxed">{c.english}</p> : !c.original ? <p className="mt-3 text-sm">No words were written down for this one. Listen to the voice above.</p> : <p className="mt-3 text-sm">{canTranslate ? "The English version could not be made this time." : "The English version needs the online AI, which is not switched on."}</p>}
      {c.language !== "English" && c.original && <details className="mt-2" open={!c.english}><summary className="cursor-pointer text-sm font-semibold">In {c.language}</summary><p className="mt-1">{c.original}</p></details>}
      {c.replies.length > 0 && <ul className="mt-4 space-y-3 border-t border-[#d8c9a6] pt-4">{c.replies.map((r) => <li key={r.id}><p className="text-sm font-semibold">{r.from}, {fmtDate(r.at)}</p>{r.text && <p>{r.text}</p>}{r.audioUrl && <audio controls preload="none" src={r.audioUrl} className="mt-1 w-full" aria-label={`${r.from}'s reply`} />}</li>)}</ul>}
      <Reply id={c.id} name={name} />
      <button type="button" className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-sm underline" onClick={async () => {
        if (!window.confirm("Delete this postcard and its recordings for good? This cannot be undone.")) return;
        try { await call(`/api/yaadein/${c.id}`, "DELETE"); router.refresh(); } catch (e) { setError((e as Error).message); }
      }}><Trash2 size={16} aria-hidden /> Delete postcard</button>
      <ErrorNote>{error}</ErrorNote>
    </article>
  );
}

function Reply({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const rec = useRecorder("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const clip: Clip | null = rec.clip;
  return (
    <form className="mt-4 space-y-3 border-t border-[#d8c9a6] pt-4" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true); setError("");
      try { await call(`/api/yaadein/${id}/reply`, "POST", form({ text: text || undefined }, { audio: clip && clipFile(clip) })); setText(""); rec.reset(); router.refresh(); } catch (err) { setError((err as Error).message); }
      setBusy(false);
    }}>
      <label className="label" htmlFor={`r-${id}`}>Reply to {name}. It plays in the next morning bulletin.</label>
      <div className="flex gap-2">
        <button type="button" className={`btn !px-3 ${rec.recording ? "btn-sos" : "btn-quiet"}`} aria-label={rec.recording ? "Stop recording" : "Record a voice reply"} onClick={() => void (rec.recording ? rec.stop() : rec.start())}>{rec.recording ? <Square size={20} aria-hidden /> : <Mic size={20} aria-hidden />}</button>
        <input id={`r-${id}`} className="field min-w-0" value={text} onChange={(e) => setText(e.target.value)} placeholder={rec.recording ? `Recording ${clock(rec.seconds)}` : "Or write a line"} />
      </div>
      {clip && <audio controls src={clip.url} className="w-full" aria-label="Your recorded reply" />}
      <ErrorNote>{error || rec.error}</ErrorNote>
      {(clip || text.trim()) && <button className="btn btn-primary" disabled={busy}>{busy ? "Sending" : "Send reply"}</button>}
    </form>
  );
}

/** Drawn stand-in when no photo was added. */
function Cassette() {
  return (
    <svg viewBox="0 0 400 300" className="w-full rounded-sm" role="img" aria-label="Drawing of a cassette tape">
      <rect width="400" height="300" fill="#E9D9B4" /><rect x="60" y="62" width="280" height="176" rx="14" fill="#144D42" /><rect x="80" y="82" width="240" height="84" rx="6" fill="#FAF5E8" />
      <path d="M80 100h240M80 116h240" stroke="#9A5B13" strokeWidth="3" /><rect x="120" y="124" width="160" height="36" rx="18" fill="#1C1712" />
      {[148, 252].map((x) => <g key={x}><circle cx={x} cy="142" r="13" fill="#FAF5E8" /><circle cx={x} cy="142" r="5" fill="#1C1712" /></g>)}
      <path d="M120 238l14-44h132l14 44z" fill="#0D372F" /><circle cx="160" cy="218" r="6" fill="#E9D9B4" /><circle cx="240" cy="218" r="6" fill="#E9D9B4" />
    </svg>
  );
}
