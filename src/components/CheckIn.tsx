"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, Sun } from "lucide-react";
import { fmtTime } from "@/lib/format";
import { sendOrKeep } from "@/lib/outbox";

const MOODS = ["Feeling good", "A bit tired", "Please call me"];

/** One button a day that says all is well. `family` is who hears about it, or empty when the member pays for themself. */
export function CheckIn({ parentId, done, family }: { parentId: string; done: { at: string; mood: string | null } | null; family: string | null }) {
  const router = useRouter();
  const [tap, setTap] = useState(done);
  const [ask, setAsk] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (done) setTap(done); }, [done]);
  const send = async (mood?: string) => {
    const before = tap;
    setTap({ at: tap?.at ?? new Date().toISOString(), mood: mood ?? tap?.mood ?? null });
    setAsk(!mood);
    setError("");
    try {
      if ((await sendOrKeep("/api/chai-checkin", "POST", { parentId, ...(mood && { moodNote: mood }) })) === "sent") router.refresh();
    } catch (e) { setTap(before); setAsk(false); setError((e as Error).message); }
  };
  return (
    <section aria-label="Daily check-in">
      {error && <p role="alert" className="mb-2 font-bold text-sos">{error}</p>}
      {tap ? (
        <div role="status" className="rounded-[16px] border-2 border-teal bg-white px-4 py-3">
          <p className="flex items-center gap-3 text-[22px] font-bold text-teal"><Check size={30} className="shrink-0" aria-hidden /> {family ? `${family} knows you are well` : "You are checked in"}</p>
          <p>At {fmtTime(tap.at)}.{tap.mood && ` “${tap.mood}”`}</p>
          {ask && !tap.mood && <div className="mt-2 grid gap-2 sm:grid-cols-3">{MOODS.map((m) => <button key={m} type="button" className="btn btn-quiet" onClick={() => void send(m)}>{m}</button>)}</div>}
        </div>
      ) : <button type="button" className="btn btn-primary min-h-[76px] w-full !text-[24px]" onClick={() => void send()}><Sun size={32} aria-hidden /> I am well today</button>}
    </section>
  );
}
