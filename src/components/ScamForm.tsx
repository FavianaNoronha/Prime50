"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Mic } from "lucide-react";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";
import { ScamResult, type ScamView } from "./ScamResult";
import { useVoice } from "./useVoice";

export function ScamForm({ parentId }: { parentId: string }) {
  const [text, setText] = useState("");
  const [number, setNumber] = useState("");
  const [result, setResult] = useState<ScamView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const voice = useVoice("en-IN", (t) => setText((x) => (x ? `${x} ${t}` : t)));
  return (
    <div className="space-y-4">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          setResult(null);
          try {
            setResult(await call<ScamView>("/api/scam-shield", "POST", { parentId, text, callerNumber: number || undefined }));
            router.refresh();
          } catch (err) {
            setError((err as Error).message);
          }
          setBusy(false);
        }}
      >
        <div>
          <label className="label" htmlFor="scam-text">What did they say or send?</label>
          <textarea id="scam-text" className="field" rows={4} required value={voice.listening ? voice.heard : text} onChange={(e) => setText(e.target.value)} placeholder="Paste the message, or tap Speak" />
          {voice.supported && (
            <button type="button" className="btn btn-quiet mt-2" onClick={voice.listening ? voice.stop : voice.start}><Mic size={22} aria-hidden />{voice.listening ? "Listening. Tap to stop" : "Speak"}</button>
          )}
        </div>
        <div><label className="label" htmlFor="scam-no">Their number (if you have it)</label><input id="scam-no" className="field" inputMode="tel" value={number} onChange={(e) => setNumber(e.target.value)} /></div>
        <ErrorNote>{error || voice.error}</ErrorNote>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Checking" : "Check it now"}</button>
      </form>
      {result && <ScamResult r={result} />}
    </div>
  );
}
