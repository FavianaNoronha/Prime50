"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Heart, Mic, Square, Star } from "lucide-react";
import { call } from "@/lib/client";
import { AXES, STAMPS, stampLabel, type Axis, type Sentiment } from "@/lib/review-rules";
import { ErrorNote } from "./bits";
import { clipFile, clock, useRecorder } from "./useRecorder";

const TONE: Record<Sentiment, string> = { WARM: "text-teal", GOOD: "text-clay", NOT_COMFORTABLE: "text-sos" };

/** Easy Mode review: three ink stamps, and a voice note if they want to say more. */
export function StampReview({ bookingId, companion, when }: { bookingId: string; companion: string; when: string }) {
  const router = useRouter();
  const [pick, setPick] = useState<Sentiment | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");
  const rec = useRecorder("");
  const send = async () => {
    setState("busy"); setError("");
    try {
      const f = new FormData();
      f.set("data", JSON.stringify({ bookingId, parentSentiment: pick }));
      if (rec.clip) f.set("audio", clipFile(rec.clip));
      await call("/api/reviews", "POST", f);
      setState("done");
      setTimeout(() => router.refresh(), 6000); // leaves the thank-you on screen long enough to read
    } catch (e) { setError((e as Error).message); setState("idle"); }
  };
  if (state === "done") return <p role="status" className="rounded-[16px] border-2 border-teal bg-white p-5 text-[22px] font-bold text-teal">{pick === "NOT_COMFORTABLE" ? "Thank you for telling us. Someone from our team will call you." : `Thank you. We have told ${companion}.`}</p>;
  return (
    <section aria-label="Stamp your last visit" className="rounded-[18px] border-2 border-ink bg-white p-4">
      <h2 className="text-[26px] font-bold leading-tight">How was {companion}?</h2>
      <p>Your visit on {when}. Choose a stamp.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {STAMPS.map((s) => <button key={s.id} type="button" aria-pressed={pick === s.id} onClick={() => setPick(s.id)} className={`stamp min-h-[84px] cursor-pointer p-3 text-[22px] font-bold leading-tight ${TONE[s.id]} ${pick === s.id ? "outline outline-4 outline-offset-2 outline-current sm:-rotate-2" : ""}`}>{s.label}</button>)}
      </div>
      {pick && (
        <div className="mt-4 space-y-3">
          <button type="button" className={`btn w-full ${rec.recording ? "btn-sos" : "btn-quiet"}`} onClick={() => void (rec.recording ? rec.stop() : rec.start())}>{rec.recording ? <><Square size={24} aria-hidden /> Stop {clock(rec.seconds)}</> : <><Mic size={26} aria-hidden /> {rec.clip ? "Record again" : "Say something more (optional)"}</>}</button>
          {rec.clip && <audio controls src={rec.clip.url} className="w-full" aria-label="Your voice review" />}
          <ErrorNote>{error || rec.error}</ErrorNote>
          <button type="button" className="btn btn-primary min-h-[76px] w-full text-[24px]" disabled={state === "busy" || rec.recording} onClick={() => void send()}>{state === "busy" ? "Sending" : "Send my stamp"}</button>
        </div>
      )}
    </section>
  );
}

type Pref = "NEUTRAL" | "FAVORITE" | "BACKUP" | "DO_NOT_MATCH";
export interface SavedReview { axes: Record<Axis, number> | null; overall: number; comment: string | null; sentiment: string | null }

const Stars = ({ n }: { n: number }) => <span className="inline-flex items-center gap-1"><Star size={18} fill="currentColor" className="text-clay" aria-hidden /> <span className="font-mono">{n.toFixed(1)} / 5</span></span>;

/** Family review: five things that matter, and a private choice about who comes next time. */
export function FamilyReview({ bookingId, companion, mine, theirs, theirName, pref }: { bookingId: string; companion: string; mine: SavedReview | null; theirs: (SavedReview & { voiceUrl: string | null }) | null; theirName: string; pref: Pref }) {
  const router = useRouter();
  const [edit, setEdit] = useState(!mine);
  const [axes, setAxes] = useState<Partial<Record<Axis, number>>>(mine?.axes ?? {});
  const [comment, setComment] = useState(mine?.comment ?? "");
  const [choice, setChoice] = useState<Pref>(pref);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const done = AXES.every(([k]) => axes[k]);
  return (
    <section className="card p-5" aria-label="Review">
      <h2 className="display text-3xl">{edit ? `How did ${companion} do?` : "Your review"}</h2>
      {theirs && <div className="mt-3 rounded-lg bg-sage p-3"><p><strong>{theirName} chose:</strong> {stampLabel(theirs.sentiment) ?? `${theirs.overall} out of 5`}</p>{theirs.voiceUrl && <audio controls preload="none" src={theirs.voiceUrl} className="mt-2 w-full" aria-label={`${theirName}'s voice review`} />}</div>}
      {!edit && mine ? (
        <div className="mt-3 space-y-2"><Stars n={mine.overall} />{mine.comment && <p>&ldquo;{mine.comment}&rdquo;</p>}{pref === "FAVORITE" && <p className="flex items-center gap-1.5 font-semibold text-teal"><Heart size={18} fill="currentColor" aria-hidden /> Your favourite. We ask {companion} first.</p>}{pref === "BACKUP" && <p className="font-semibold text-teal">Your backup. We ask {companion} when your favourite cannot come.</p>}{pref === "DO_NOT_MATCH" && <p className="text-sm">We will not send {companion} again. They are not told.</p>}<button type="button" className="btn btn-quiet" onClick={() => setEdit(true)}>Change my review</button></div>
      ) : (
        <form className="mt-4 space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true); setError("");
          try { await call("/api/reviews", "POST", { bookingId, axes, commentText: comment || undefined, preference: choice, privateReason: choice === "DO_NOT_MATCH" ? reason || undefined : undefined }); setEdit(false); router.refresh(); } catch (err) { setError((err as Error).message); }
          setBusy(false);
        }}>
          {AXES.map(([k, label]) => (
            <fieldset key={k} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"><legend className="float-left font-semibold">{label}</legend>
              <span className="flex">{[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="flex size-11 cursor-pointer items-center justify-center rounded-lg has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-teal">
                  <input type="radio" name={k} value={n} required checked={axes[k] === n} onChange={() => setAxes((a) => ({ ...a, [k]: n }))} className="sr-only" aria-label={`${label}: ${n} out of 5`} />
                  <Star size={26} aria-hidden className="text-clay" fill={(axes[k] ?? 0) >= n ? "currentColor" : "none"} />
                </label>
              ))}</span>
            </fieldset>
          ))}
          <div><label className="label" htmlFor="rv-c">Anything to add?</label><textarea id="rv-c" className="field" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} /></div>
          <fieldset><legend className="label">Next time</legend>
            <div className="space-y-1">{([["NEUTRAL", "No preference"], ["FAVORITE", `Favourite: ask ${companion} first`], ["BACKUP", `Backup: ask ${companion} when my favourite cannot come`], ["DO_NOT_MATCH", "Quietly do not match again"]] as const).map(([v, l]) => <label key={v} className="flex min-h-11 items-center gap-2"><input type="radio" name="pref" className="size-5 accent-teal" checked={choice === v} onChange={() => setChoice(v)} /> {l}</label>)}</div>
          </fieldset>
          {choice === "DO_NOT_MATCH" && <div><label className="label" htmlFor="rv-r">Reason (only our team sees this)</label><input id="rv-r" className="field" value={reason} onChange={(e) => setReason(e.target.value)} /><p className="mt-1 text-sm text-muted">{companion} is not told. Any visit already booked with them goes to someone else.</p></div>}
          <ErrorNote>{error}</ErrorNote>
          <button className="btn btn-primary" disabled={busy || !done}>{busy ? "Saving" : "Send review"}</button>
        </form>
      )}
    </section>
  );
}
