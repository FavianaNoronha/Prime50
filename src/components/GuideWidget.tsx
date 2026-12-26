"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircleQuestion, Mic, Send, Square, Volume2, VolumeX, X } from "lucide-react";
import type { Role } from "@prisma/client";
import { START_IDEAS, WELCOME, type GuideLang, type GuideReply, type GuideState, type Visit } from "@/lib/ai/guide";
import { BRAND, service } from "@/lib/catalog";
import { call } from "@/lib/client";
import { fmtDateTime, fromIst, money } from "@/lib/format";
import { FirstVisitForm, keepVisit } from "./FirstVisitForm";
import { VOICE_LANGS, canSpeak, hush, speak, useVoice } from "./useVoice";

const EVENT = "p50:guide";
const openGuide = (detail: { listen?: boolean; lang: GuideLang }) => window.dispatchEvent(new CustomEvent(EVENT, { detail }));
/** Public pages where a newcomer may want help. The form pages keep their own space. */
const PAGES = ["/", "/careers", "/contact", "/privacy", "/terms", "/login", "/register"];
const LangPick = ({ id, value, onChange }: { id: string; value: GuideLang; onChange: (l: GuideLang) => void }) => (
  <><label htmlFor={id} className="sr-only">Language</label><select id={id} className="field !w-auto !min-w-0 !px-2" value={value} onChange={(e) => onChange(e.target.value as GuideLang)}>{VOICE_LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></>
);

/** On the front page: hear what this is in your own language, or ask. Nothing plays until it is tapped. */
export function GuideIntro() {
  const [lang, setLang] = useState<GuideLang>("en-IN");
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [silent, setSilent] = useState(false);
  const run = useRef(0);
  useEffect(() => () => { run.current++; hush(); }, []);
  const stop = () => { run.current++; hush(); setPlaying(false); };
  const play = async (l: GuideLang) => {
    const mine = ++run.current;
    hush();
    setOpen(true);
    setPlaying(true);
    const can = await canSpeak(l);
    if (run.current !== mine) return;
    setSilent(!can);
    if (!can) return setPlaying(false);
    speak(WELCOME[l], l, () => { if (run.current === mine) setPlaying(false); });
  };
  return (
    <section id="guide-intro" aria-label="Hear about it or ask" className="mt-7 rounded-[22px] bg-white p-5 shadow-xl shadow-ink/10">
      <p className="mb-3 font-semibold">New here? Hear it in a minute, or just ask.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={() => (playing ? stop() : void play(lang))}>{playing ? <Square size={18} aria-hidden /> : <Volume2 size={20} aria-hidden />} {playing ? "Stop" : "Listen"}</button>
        <button type="button" className="btn btn-quiet" onClick={() => { stop(); openGuide({ lang }); }}><MessageCircleQuestion size={20} aria-hidden /> Ask a question</button>
        <LangPick id="intro-lang" value={lang} onChange={(l) => { setLang(l); if (open) void play(l); }} />
      </div>
      {open && <div className="mt-3 border-t border-line pt-3">{silent && <p role="status" className="mb-2 font-semibold">This device has no voice for that language, so here it is to read.</p>}<p lang={lang}>{WELCOME[lang]}</p></div>}
    </section>
  );
}

interface Msg extends Partial<GuideReply> { from: "me" | "guide"; text: string }

export function GuideWidget({ role }: { role: Role | null }) {
  const path = usePathname();
  // Staff and companions have their own screens. Members keep their own helper inside the app.
  if (!PAGES.includes(path) || (role && role !== "PAYER" && role !== "PARENT")) return null;
  return <Guide key={path} signedIn={!!role} front={path === "/"} />;
}

function Guide({ signedIn, front }: { signedIn: boolean; front: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [state, setState] = useState<GuideState>({});
  const [visit, setVisit] = useState<Visit | null>(null);
  const [form, setForm] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lang, setLang] = useState<GuideLang>("en-IN");
  const [aloud, setAloud] = useState(false);

  const book = useCallback((v: Visit) => {
    if (!signedIn) return setForm(true);
    keepVisit(v);
    location.assign("/dashboard/book");
  }, [signedIn]);
  const send = useCallback(async (message: string) => {
    const history = msgs.slice(-10).map(({ from, text }) => ({ from, text: text.slice(0, 1200) }));
    setBusy(true);
    setError("");
    setForm(false);
    hush();
    setMsgs((m) => [...m, { from: "me", text: message }]);
    try {
      const r = await call<GuideReply>("/api/ai/guide", "POST", { message, history, state, lang });
      setMsgs((m) => [...m, { from: "guide", ...r }]);
      setState(r.state);
      const kept = r.visit ?? (r.open || r.state.slots?.place ? visit : null);
      setVisit(kept);
      if (aloud) { const l = r.lang ?? "en-IN"; if (await canSpeak(l)) speak(r.text, l); }
      if (r.open && kept) book(kept);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }, [aloud, book, lang, msgs, state, visit]);

  const voice = useVoice(lang, (t) => { void send(t); });
  const { start } = voice;
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ listen?: boolean; lang: GuideLang }>).detail;
      setLang(d.lang);
      if (!ref.current?.open) ref.current?.showModal();
      if (document.documentElement.dataset.uiMode === "senior") setAloud(true);
      if (d.listen) start();
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, [start]);
  useEffect(() => { if (msgs.length || busy) end.current?.scrollIntoView({ block: "end" }); }, [msgs, busy]);
  const close = () => { voice.stop(); hush(); ref.current?.close(); };
  // The front page has its own Ask button. This one waits until that is out of sight.
  const [near, setNear] = useState(front);
  useEffect(() => {
    const el = document.getElementById("guide-intro");
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const last = msgs.at(-1);

  return (
    <>
      <button type="button" onClick={() => openGuide({ lang })} className={`${near ? "invisible " : ""}no-print btn btn-primary fixed bottom-[calc(1.25rem+var(--safe-bottom))] right-4 z-30 min-h-14 rounded-full !px-5 shadow-lg shadow-ink/20`}>
        <MessageCircleQuestion size={22} aria-hidden /> Ask {BRAND}
      </button>
      <dialog ref={ref} aria-label={`${BRAND} guide`} onClose={() => hush()} className="m-0 ml-auto h-dvh max-h-none w-full max-w-none bg-mist p-0 text-ink backdrop:bg-ink/55 sm:w-[30rem] [[data-ui-mode=senior]_&]:sm:w-[42rem]">
        <div className="flex h-full flex-col">
          <div className="flex flex-wrap items-center justify-end gap-2 border-b border-line bg-white px-4 pb-3 pt-[calc(0.75rem+var(--safe-top))]">
            <h2 className="display mr-auto text-2xl">{BRAND} guide</h2>
            <LangPick id="guide-lang" value={lang} onChange={setLang} />
            <button type="button" className="btn btn-quiet !px-3" aria-pressed={aloud} aria-label={aloud ? "Stop reading replies aloud" : "Read replies aloud"} onClick={() => { if (aloud) hush(); setAloud(!aloud); }}>{aloud ? <Volume2 size={20} aria-hidden /> : <VolumeX size={20} aria-hidden />}</button>
            <button type="button" className="btn btn-quiet !px-3" aria-label="Close guide" onClick={close}><X size={20} aria-hidden /></button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <div aria-live="polite" className="space-y-4">
              <p className="w-fit max-w-[92%] rounded-2xl rounded-bl-sm bg-white px-4 py-2.5">Hello. I am an AI guide, not a person. I can explain what {BRAND} does and help you book a visit. I do not save this chat.</p>
              {msgs.map((m, i) => (
                <div key={i} className={m.from === "me" ? "flex justify-end" : "space-y-3"}>
                  <p lang={m.lang} className={`w-fit max-w-[92%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 ${m.from === "me" ? "rounded-br-sm bg-teal text-white" : "rounded-bl-sm bg-white"}`}>{m.text}</p>
                  {m.links?.map((l) => l.href.startsWith("tel:") ? <a key={l.href} href={l.href} className="btn btn-sos">{l.label}</a> : <Link key={l.href} href={l.href} onClick={close} className="btn btn-quiet">{l.label}</Link>)}
                </div>
              ))}
              {busy && <p className="text-muted">One moment</p>}
              {(error || voice.error) && <p role="alert" className="font-semibold text-sos">{error || voice.error}</p>}
            </div>
            {visit && !busy && (
              <div className="card p-4">
                <p className="tag tag-clay">Not booked yet</p>
                <p className="mt-2 font-semibold">{service(visit.serviceType).name}</p>
                <p>{fmtDateTime(fromIst(visit.date, visit.time))}, India time</p>
                <p>{visit.place}</p>
                {visit.notes && <p className="text-muted">{visit.notes}</p>}
                <p className="mt-2 font-mono text-sm">{service(visit.serviceType).quote ? "Free assessment" : `${money(service(visit.serviceType).inr, "INR")}, or ${money(service(visit.serviceType).usd, "USD")} from abroad. Pay before the visit`}</p>
                {!form && <button type="button" className="btn btn-primary mt-3 w-full" onClick={() => book(visit)}>Book this visit</button>}
              </div>
            )}
            {visit && form && !busy && <FirstVisitForm visit={visit} />}
            {!busy && !form && !visit && (last ? last.ideas : START_IDEAS)?.length ? (
              <div className="flex flex-wrap gap-2">{(last ? last.ideas! : START_IDEAS).map((i) => <button key={i} type="button" className="btn btn-quiet text-left" onClick={() => void send(i)}>{i}</button>)}</div>
            ) : null}
            <div ref={end} />
          </div>

          <div className="border-t border-line bg-white px-3 pb-[calc(0.75rem+var(--safe-bottom))] pt-3">
            {voice.supported && (
              <button type="button" onClick={voice.listening ? voice.stop : voice.start} disabled={busy} className={`only-senior btn mb-3 min-h-[84px] w-full text-[24px] ${voice.listening ? "btn-sos" : "btn-primary"}`}>
                <Mic size={36} aria-hidden /> {voice.listening ? "Listening. Tap when done" : "Tap and speak"}
              </button>
            )}
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = draft.trim(); if (!t || busy) return; setDraft(""); void send(t); }}>
              <label htmlFor="guide-text" className="sr-only">Your question</label>
              <input id="guide-text" className="field" autoComplete="off" maxLength={600} placeholder={voice.listening ? "Listening" : "Type here"} value={voice.listening ? voice.heard : draft} onChange={(e) => setDraft(e.target.value)} />
              {voice.supported && <button type="button" className={`only-family btn !px-3 ${voice.listening ? "btn-sos" : "btn-quiet"}`} aria-label={voice.listening ? "Stop listening" : "Speak"} onClick={voice.listening ? voice.stop : voice.start}><Mic size={20} aria-hidden /></button>}
              <button className="btn btn-primary !px-4" disabled={busy} aria-label="Send"><Send size={20} aria-hidden /></button>
            </form>
          </div>
        </div>
      </dialog>
    </>
  );
}
