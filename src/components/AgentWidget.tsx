"use client";
import { BRAND } from "@/lib/catalog";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Coffee, MessageCircleHeart, Mic, Send, Volume2, VolumeX, X } from "lucide-react";
import { call } from "@/lib/client";
import type { AgentReply, Card } from "@/lib/ai/cards";
import { ratingText } from "@/lib/review-rules";
import { MedList } from "./MedList";
import { ScamResult } from "./ScamResult";
import { startMeter } from "./useRecorder";
import { VOICE_LANGS, hush, speak, useVoice } from "./useVoice";

const EVENT = "p50:agent";
/** Opens the assistant from anywhere. Pass true to start listening straight away. */
export const openAgent = (listen = false) => window.dispatchEvent(new CustomEvent(EVENT, { detail: listen }));

interface Msg { from: "me" | "helper"; text: string; cards?: Card[] }

export function AgentWidget({ parentId, parentName, isMember, measure }: { parentId: string; parentName: string; isMember: boolean; measure: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [pending, setPending] = useState<AgentReply["pending"]>(null);
  const [convo, setConvo] = useState<string>();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lang, setLang] = useState<string>("en-IN");
  const [aloud, setAloud] = useState(false);
  const router = useRouter();

  const send = useCallback(async (input: { message?: string; action?: "confirm" | "cancel" }) => {
    setBusy(true);
    setError("");
    setPending(null);
    setMsgs((m) => [...m, { from: "me", text: input.message ?? (input.action === "confirm" ? "Yes, confirm" : "No, cancel") }]);
    try {
      const r = await call<AgentReply>("/api/ai/agent", "POST", { ...input, conversationId: convo, parentId });
      setConvo(r.conversationId);
      setPending(r.pending);
      setMsgs((m) => [...m, { from: "helper", text: r.text, cards: r.cards }]);
      if (aloud) speak(r.text, lang);
      if (r.tools.some((t) => ["create_booking", "mark_medicine_taken", "analyze_scam_risk", "trigger_sos_alert", "submit_chai_checkin"].includes(t))) router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }, [aloud, convo, lang, parentId, router]);

  // For members who opted in to Voice Wellness, times the pauses while they speak. Loudness only, no sound is kept.
  // Android phones let one thing use the microphone at a time, so there it would stop the helper from hearing.
  const meter = useRef<ReturnType<typeof startMeter> | null>(null);
  const voice = useVoice(lang, (t) => {
    const m = meter.current?.stop();
    if (m) void call("/api/voice-wellness", "POST", { parentId, transcript: t, ...m }).catch(() => {});
    void send({ message: t });
  });
  const { listening } = voice;
  useEffect(() => {
    if (!listening || !measure || !isMember || /android/i.test(navigator.userAgent)) return;
    let stream: MediaStream | undefined, over = false;
    navigator.mediaDevices?.getUserMedia({ audio: true }).then((s) => {
      if (over) return s.getTracks().forEach((t) => t.stop());
      stream = s;
      meter.current = startMeter(s);
    }).catch(() => {});
    return () => { over = true; meter.current?.stop(); meter.current = null; stream?.getTracks().forEach((t) => t.stop()); };
  }, [listening, measure, isMember]);
  const { start } = voice;

  // A different member means a fresh conversation, so details never cross over.
  useEffect(() => { setMsgs([]); setConvo(undefined); setPending(null); }, [parentId]);
  useEffect(() => {
    const on = (e: Event) => {
      if (!ref.current?.open) ref.current?.showModal();
      if (document.documentElement.dataset.uiMode === "senior") setAloud(true);
      if ((e as CustomEvent<boolean>).detail) start();
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, [start]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, busy]);

  const whose = isMember ? "my" : `${parentName}'s`;
  const ideas = [isMember ? "Book a doctor visit tomorrow at 10 AM" : `Book a doctor visit for ${parentName} tomorrow at 10 AM`, `What are ${whose} medicines today?`, "What changed at the last doctor visit?", "Is this call a scam?"];
  const close = () => { voice.stop(); hush(); ref.current?.close(); };

  return (
    <>
      <button type="button" onClick={() => openAgent()} className="only-family btn btn-primary ask-float fixed bottom-5 right-4 z-30 min-h-14 min-w-14 rounded-full !px-4 md:!px-5 shadow-lg shadow-ink/20">
        <MessageCircleHeart size={22} aria-hidden /> <span className="sr-only md:not-sr-only">Ask {BRAND}</span>
      </button>
      <dialog ref={ref} aria-label={`${BRAND} helper`} className="m-0 ml-auto h-dvh max-h-none w-full max-w-none bg-mist p-0 text-ink backdrop:bg-ink/55 sm:w-[30rem] [[data-ui-mode=senior]_&]:sm:w-[42rem]">
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-2 border-b border-line bg-white px-4 py-3">
            <h2 className="display text-2xl">Your helper</h2>
            <select aria-label="Speaking language" className="field ml-auto !w-auto !min-w-0 !px-2" value={lang} onChange={(e) => setLang(e.target.value)}>
              {VOICE_LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <button type="button" className="btn btn-quiet !px-3" aria-pressed={aloud} aria-label={aloud ? "Stop reading replies aloud" : "Read replies aloud"} onClick={() => { if (aloud) hush(); setAloud(!aloud); }}>{aloud ? <Volume2 size={20} aria-hidden /> : <VolumeX size={20} aria-hidden />}</button>
            <button type="button" className="btn btn-quiet !px-3" aria-label="Close helper" onClick={close}><X size={20} aria-hidden /></button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
            {!msgs.length && (
              <div>
                <p className="mb-3">Ask in your own words. I will always check with you before booking anything.</p>
                <div className="flex flex-col items-start gap-2">{ideas.map((i) => <button key={i} type="button" className="btn btn-quiet !justify-start text-left" onClick={() => void send({ message: i })}>{i}</button>)}</div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={m.from === "me" ? "flex justify-end" : "space-y-3"}>
                <p className={`w-fit max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 ${m.from === "me" ? "rounded-br-sm bg-teal text-white" : "rounded-bl-sm bg-white"}`}>{m.text}</p>
                {m.cards?.map((c, j) => <CardView key={j} c={c} close={close} />)}
              </div>
            ))}
            {pending && !busy && (
              <div className="grid grid-cols-2 gap-3">
                <button type="button" className={`btn ${pending === "sos" ? "btn-sos" : "btn-primary"}`} onClick={() => void send({ action: "confirm" })}>{pending === "sos" ? "Yes, send help" : "Confirm"}</button>
                <button type="button" className="btn btn-quiet" onClick={() => void send({ action: "cancel" })}>{pending === "sos" ? "No, I am fine" : "Not yet"}</button>
              </div>
            )}
            {busy && <p className="text-muted">One moment</p>}
            {(error || voice.error) && <p role="alert" className="font-semibold text-sos">{error || voice.error}</p>}
            <div ref={end} />
          </div>

          <div className="border-t border-line bg-white p-3">
            {voice.supported && (
              <button type="button" onClick={voice.listening ? voice.stop : voice.start} disabled={busy} className={`only-senior btn mb-3 min-h-[84px] w-full text-[24px] ${voice.listening ? "btn-sos" : "btn-primary"}`}>
                <Mic size={36} aria-hidden /> {voice.listening ? "Listening. Tap when done" : "Tap and speak"}
              </button>
            )}
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = draft.trim(); if (!t || busy) return; setDraft(""); void send({ message: t }); }}>
              <label htmlFor="agent-text" className="sr-only">Your message</label>
              <input id="agent-text" className="field" autoComplete="off" placeholder={voice.listening ? "Listening" : "Type here"} value={voice.listening ? voice.heard : draft} onChange={(e) => setDraft(e.target.value)} />
              {voice.supported && <button type="button" className={`only-family btn !px-3 ${voice.listening ? "btn-sos" : "btn-quiet"}`} aria-label={voice.listening ? "Stop listening" : "Speak"} onClick={voice.listening ? voice.stop : voice.start}><Mic size={20} aria-hidden /></button>}
              <button className="btn btn-primary !px-4" disabled={busy} aria-label="Send"><Send size={20} aria-hidden /></button>
            </form>
          </div>
        </div>
      </dialog>
    </>
  );
}

function CardView({ c, close }: { c: Card; close: () => void }) {
  const box = "card p-4";
  switch (c.kind) {
    case "eligibility":
      return <div className={box}><p className="font-mono text-2xl font-semibold">{c.age}</p><p className="font-semibold">{c.eligible ? "Eligible for membership" : "Not eligible yet"}</p></div>;
    case "companions":
      return <ul className={`${box} divide-y divide-line`}>{c.people.length ? c.people.slice(0, 4).map((p) => <li key={p.name} className="py-2"><p className="font-semibold">{p.name} <span className="text-sm font-normal">{p.favourite && "Your favourite. "}{ratingText(p)}</span></p><p className="text-sm text-muted">{p.qualification}. Speaks {p.languages}</p></li>) : <li>No match near {c.city}</li>}</ul>;
    case "booking_draft":
    case "booking_done":
      return (
        <div className={`${box} ${c.kind === "booking_done" ? "!border-teal" : ""}`}>
          <p className={`tag ${c.kind === "booking_done" ? "tag-teal" : "tag-clay"}`}>{c.kind === "booking_done" ? "Booked" : "Not booked yet"}</p>
          <p className="mt-2 font-semibold">{c.service} for {c.parentName}</p>
          <p>{c.when}</p><p>{c.where}</p>
          {c.kind === "booking_draft" && <>{c.notes && <p className="text-muted">{c.notes}</p>}<p className="mt-2 font-mono text-sm">{c.price}</p></>}
          {c.kind === "booking_done" && <Link href={`/dashboard/visits/${c.bookingId}`} onClick={close} className="link mt-2 inline-block">{c.payLink ? "Pay and see details" : "See the visit"}</Link>}
        </div>
      );
    case "medicines":
      return <div className={box}><MedList meds={c.meds} /></div>;
    case "scam":
      return <ScamResult r={c} />;
    case "chai":
      return <div className={`${box} flex items-center gap-3`}><Coffee size={28} className="shrink-0 text-clay" aria-hidden /><p><strong>Chai check-in for {c.parentName}</strong><br />{c.at}{c.note && <><br />&ldquo;{c.note}&rdquo;</>}</p></div>;
    case "vault":
      return <>{c.items.map((i) => <div key={i.title} className={box}><p className="text-sm font-semibold text-muted">{i.title}</p><p className="mt-1">{i.text}</p>{i.bookingId && <Link href={`/dashboard/visits/${i.bookingId}`} onClick={close} className="link mt-2 inline-block">Open the report</Link>}</div>)}</>;
    case "visits":
      return <ul className={`${box} divide-y divide-line`}>{c.items.map((i) => <li key={i.id} className="py-2"><p className="font-semibold">{i.when}</p><p>{i.title}</p><p className="text-sm text-muted">{i.status}</p></li>)}</ul>;
    case "sos_draft":
      return <a href="tel:112" className="btn btn-sos w-full">Call 112 now</a>;
    case "sos_done":
      return <div className="rounded-[14px] bg-sos p-4 text-white"><p className="font-bold">Alert open for {c.parentName}</p><a href="tel:112" className="btn mt-3 bg-white text-sos">Call 112</a></div>;
  }
}
