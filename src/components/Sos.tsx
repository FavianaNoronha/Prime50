"use client";
import { useEffect, useRef, useState } from "react";
import { PhoneCall, Siren } from "lucide-react";
import { call } from "@/lib/client";
import { DEMO_MODE } from "@/lib/catalog";
import { speak } from "./useVoice";

const SECONDS = 5;

/** One tap starts it. Five seconds to cancel an accidental press, then it sends by itself. */
export function SosButton({ parentId, contactName, contactPhone, className, children, own = false }: { own?: boolean; parentId: string; contactName?: string | null; contactPhone?: string | null; className: string; children?: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [phase, setPhase] = useState<"off" | "count" | "sending" | "sent" | "failed">("off");
  const [left, setLeft] = useState(SECONDS);
  const [reached, setReached] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [waited, setWaited] = useState(0);
  const alertId = useRef("");
  const at = useRef<{ lat: number; lng: number; accuracy: number } | null>(null);
  const told = useRef(false);
  const [placed, setPlaced] = useState(false);
  /** Only in the member's own hands, and only now. The alert never waits for it. */
  const locate = () => {
    at.current = null; told.current = false; setPlaced(false);
    if (own) navigator.geolocation?.getCurrentPosition((g) => { at.current = { lat: g.coords.latitude, lng: g.coords.longitude, accuracy: Math.min(g.coords.accuracy, 1_000_000) }; setPlaced(true); }, () => { /* the home pin is used instead */ }, { enableHighAccuracy: true, timeout: 20_000 });
  };

  const send = async (quiet = false) => {
    if (!quiet) setPhase("sending");
    try {
      // A weak signal can hang for minutes. After this long the screen says so and offers the phone instead.
      const r = await call<{ id: string; reached: boolean }>("/api/sos", "POST", { parentId, at: at.current ?? undefined }, 12_000);
      if (at.current) told.current = true;
      alertId.current = r.id;
      setReached(r.reached);
      setAnswered(false);
      setWaited(0);
      setPhase((now) => (now === "off" ? now : "sent"));
    } catch {
      setPhase((now) => (now === "off" ? now : "failed"));
      return;
    }
    // After the catch, so that trouble with the voice can never make a sent alert look unsent.
    speak("Alert sent. If it is serious, call one one two now.");
  };
  // Once sent, it watches for someone at the desk to answer. If it could not be sent, it keeps trying by itself.
  useEffect(() => {
    if (phase !== "sent" && phase !== "failed") return;
    const again = async () => {
      if (phase === "failed") return send(true);
      try {
        const s = await call<{ answered: boolean; reached: boolean; waited: number }>(`/api/sos/${alertId.current}`, "GET", undefined, 8000);
        setAnswered(s.answered); setReached(s.reached); setWaited(s.waited);
      } catch { /* the next look may get through */ }
    };
    const t = setInterval(() => void again(), phase === "failed" ? 15_000 : 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  // A position that came after the alert had gone is added to it. The server knows it is the same press.
  useEffect(() => {
    if (phase !== "sent" || !placed || told.current || !at.current) return;
    told.current = true;
    void call("/api/sos", "POST", { parentId, at: at.current }, 12_000).catch(() => { told.current = false; });
  }, [phase, placed, parentId]);
  useEffect(() => {
    if (phase !== "count") return;
    if (left <= 0) { void send(); return; }
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, left]);

  const close = () => { setPhase("off"); ref.current?.close(); };
  return (
    <>
      <button type="button" className={className} onClick={() => { setLeft(SECONDS); setPhase("count"); locate(); ref.current?.showModal(); speak("Sending an emergency alert in five seconds."); }}>
        {children ?? <><Siren size={20} aria-hidden /> SOS</>}
      </button>
      <dialog ref={ref} aria-label="Emergency SOS" onCancel={(e) => { if (phase === "sending") e.preventDefault(); else setPhase("off"); }} className="m-0 h-dvh max-h-none w-dvw max-w-none bg-[#7f1d1d] p-0 text-white">
        <div className="mx-auto flex min-h-full max-w-lg flex-col justify-center gap-5 p-6 text-[22px]">
          {phase === "count" && (
            <>
              <h2 className="text-[34px] font-bold leading-tight">Sending for help in</h2>
              <p className="font-mono text-[110px] font-bold leading-none" aria-live="assertive">{left}</p>
              <button type="button" className="btn min-h-[76px] bg-white text-[24px] text-[#7f1d1d]" onClick={() => void send()}>Send now</button>
              <button type="button" className="btn min-h-[76px] border-2 border-white text-[24px] text-white" onClick={close}>Cancel, I am fine</button>
              <a href="tel:112" className="btn min-h-[60px] text-[22px] text-white underline"><PhoneCall size={26} aria-hidden /> Call 112 now</a>
            </>
          )}
          {phase === "sending" && <><h2 className="text-[34px] font-bold">Sending your alert</h2><a href="tel:112" className="btn min-h-[76px] bg-white text-[24px] text-[#7f1d1d]"><PhoneCall size={28} aria-hidden /> Call 112</a></>}
          {(phase === "sent" || phase === "failed") && (
            <>
              <h2 className="text-[34px] font-bold leading-tight" role="alert">{phase === "sent" ? "Alert sent" : "The alert did not send"}</h2>
              <p>{phase === "sent" ? !DEMO_MODE && !reached ? "Your alert is saved with your address." : `Our emergency desk, your companion if one is booked${contactName ? `, and ${contactName}` : ""} have the alert and your address.` : "Please call now. We keep trying to send it while this page is open."}</p>
              {phase === "sent" && (answered ? <p role="status" className="rounded-lg bg-white p-3 font-semibold text-[#14532d]">Our desk has seen your alert and is dealing with it.</p> : waited >= 2 ? <p role="alert" className="rounded-lg bg-white p-3 font-semibold text-[#7f1d1d]">Nobody at our desk has answered yet. Please call now.</p> : null)}
              {!DEMO_MODE && !reached && phase === "sent" && !answered && <p className="rounded-lg bg-white/15 p-3 font-semibold">The alert is on our desk&rsquo;s screen, but nobody has been phoned. Please call now.</p>}
              {DEMO_MODE && phase === "sent" && <p className="rounded-lg bg-white/15 p-3">This is a demo. The alert was only recorded in the app, and nobody has been called. In a real emergency, call 112.</p>}
              <a href="tel:112" className="btn min-h-[76px] bg-white text-[24px] text-[#7f1d1d]"><PhoneCall size={28} aria-hidden /> Call 112</a>
              {contactPhone && <a href={`tel:${contactPhone.replace(/\s/g, "")}`} className="btn min-h-[76px] border-2 border-white text-[24px] text-white"><PhoneCall size={28} aria-hidden /> Call {contactName ?? "my contact"}</a>}
              {phase === "failed" && <button type="button" className="btn min-h-[76px] border-2 border-white text-[24px] text-white" onClick={() => void send()}>Try the alert again</button>}
              <button type="button" className="btn min-h-[60px] text-[22px] text-white underline" onClick={close}>Close</button>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
