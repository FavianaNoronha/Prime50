"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Clock, Languages, MapPin } from "lucide-react";
import { call } from "@/lib/client";
import { fmtDayLong, fmtTime, money } from "@/lib/format";
import type { OfferView } from "@/lib/offers";
import { ErrorNote } from "./bits";

const left = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h} hr ${m} min` : `${m}:${String(s % 60).padStart(2, "0")}`; };

export function JobSwitch({ on: initial }: { on: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [error, setError] = useState("");
  useEffect(() => setOn(initial), [initial]);
  return (
    <div className={`mb-6 rounded-[14px] p-4 ${on ? "bg-[#dcefe9]" : "bg-clay-soft"}`}>
      <label className="flex cursor-pointer items-center justify-between gap-4"><span><strong className="block text-lg">{on ? "You are taking new jobs" : "You are not taking new jobs"}</strong><span className="text-sm">{on ? "Requests near you show up here." : "Visits you have already accepted are still yours."}</span></span>
        <input type="checkbox" role="switch" className="size-8 shrink-0 accent-teal" aria-label="Taking new jobs" checked={on} onChange={async (e) => {
          const next = e.target.checked;
          setOn(next); setError("");
          try { await call("/api/companion/taking-jobs", "PATCH", { on: next }); router.refresh(); } catch (err) { setOn(!next); setError((err as Error).message); }
        }} />
      </label>
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

export function JobOffers({ offers }: { offers: OfferView[] }) {
  return <ul className="space-y-4">{offers.map((o) => <Offer key={o.id} o={o} />)}</ul>;
}

function Offer({ o }: { o: OfferView }) {
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const by = new Date(o.expiresAt).getTime(), over = now !== null && now >= by;
  useEffect(() => { const tick = () => setNow(Date.now()); tick(); const t = setInterval(tick, 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (over) router.refresh(); }, [over, router]);
  const answer = async (accept: boolean) => {
    setBusy(true); setError("");
    try {
      const r = await call<{ bookingId?: string }>(`/api/offers/${o.id}`, "PATCH", { accept });
      if (r.bookingId) router.push(`/companion/visit/${r.bookingId}`);
      router.refresh();
    } catch (e) { setError((e as Error).message); setBusy(false); router.refresh(); }
  };
  return (
    <li className="card border-2 !border-teal p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xl font-semibold">{o.service}</p><p className="text-lg">{fmtDayLong(o.at)}, {fmtTime(o.at)}</p></div><p className="text-right"><strong className="block font-mono text-2xl">{money(o.payInr, "INR")}</strong><span className="text-sm text-muted">you earn</span></p></div>
      <ul className="mt-3 space-y-1.5">{([[MapPin, o.area], [Clock, `About ${o.minutes / 60} ${o.minutes === 60 ? "hour" : "hours"}`], [Languages, `Speaks ${o.languages}`]] as const).map(([Icon, t]) => <li key={t} className="flex gap-2"><Icon size={19} className="mt-1 shrink-0 text-teal" aria-hidden />{t}</li>)}</ul>
      <p className="mt-3 text-sm text-muted">Name, address and medical notes open when you accept.</p>
      <p className="mt-3 font-semibold" role="timer">{now === null ? "\u00a0" : over ? "Time is up" : <>Answer within <span className="font-mono">{left(by - now)}</span></>}</p>
      <div className="mt-3 grid grid-cols-2 gap-3"><button type="button" className="btn btn-primary min-h-14" disabled={busy || over} onClick={() => void answer(true)}>Accept</button><button type="button" className="btn btn-quiet min-h-14" disabled={busy || over} onClick={() => void answer(false)}>Decline</button></div>
      <ErrorNote>{error}</ErrorNote>
    </li>
  );
}
