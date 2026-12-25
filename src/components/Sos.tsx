"use client";
import { useEffect, useRef, useState } from "react";
import { PhoneCall, Siren } from "lucide-react";
import { call } from "@/lib/client";
import { DEMO_MODE } from "@/lib/catalog";
import { speak } from "./useVoice";

const SECONDS = 5;

/** One tap starts it. Five seconds to cancel an accidental press, then it sends by itself. */
export function SosButton({ parentId, contactName, contactPhone, className, children }: { parentId: string; contactName?: string | null; contactPhone?: string | null; className: string; children?: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [phase, setPhase] = useState<"off" | "count" | "sending" | "sent" | "failed">("off");
  const [left, setLeft] = useState(SECONDS);
  const [reached, setReached] = useState(false);

  const send = async () => {
    setPhase("sending");
    try {
      setReached((await call<{ reached: boolean }>("/api/sos", "POST", { parentId })).reached);
      setPhase("sent");
      speak("Alert sent. If it is serious, call one one two now.");
    } catch {
      setPhase("failed");
    }
  };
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
      <button type="button" className={className} onClick={() => { setLeft(SECONDS); setPhase("count"); ref.current?.showModal(); speak("Sending an emergency alert in five seconds."); }}>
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
            </>
          )}
          {phase === "sending" && <h2 className="text-[34px] font-bold">Sending your alert</h2>}
          {(phase === "sent" || phase === "failed") && (
            <>
              <h2 className="text-[34px] font-bold leading-tight" role="alert">{phase === "sent" ? "Alert sent" : "The alert did not send"}</h2>
              <p>{phase === "sent" ? !DEMO_MODE && !reached ? "Your alert is saved with your address." : `Our emergency desk, your companion if one is booked${contactName ? `, and ${contactName}` : ""} have the alert and your address.` : "Check your internet, and please call now."}</p>
              {!DEMO_MODE && !reached && phase === "sent" && <p className="rounded-lg bg-white/15 p-3 font-semibold">The alert is on our desk&rsquo;s screen, but nobody has been phoned. Please call now.</p>}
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
