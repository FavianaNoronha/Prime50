"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { call } from "@/lib/client";
import { ActionButton } from "./ActionButton";
import { ErrorNote } from "./bits";

const NEXT = { ASSIGNED: ["EN_ROUTE", "I am on my way"], EN_ROUTE: ["IN_PROGRESS", "Check in here"], IN_PROGRESS: ["COMPLETED", "Finish: member is safe at home"] } as const;

const ETA = [10, 15, 20, 30, 45, 60, 90, 120];

/** Before setting off, or on the way: a new arrival time for the family. */
export function ArrivalTime({ id, eta }: { id: string; eta: string | null }) {
  const router = useRouter();
  const [error, setError] = useState("");
  return <div className="card p-4"><label className="label" htmlFor="at-eta">{eta ? `The family expects you by ${eta}. Change it to` : "Tell the family when you will be there"}</label><select id="at-eta" className="field" value="" onChange={async (e) => { setError(""); try { await call(`/api/bookings/${id}/eta`, "PATCH", { minutes: Number(e.target.value) }); router.refresh(); } catch (x) { setError((x as Error).message); } }}><option value="" disabled>Choose</option>{ETA.map((m) => <option key={m} value={m}>In {m < 60 ? `${m} minutes` : m === 60 ? "1 hour" : `${m / 60} hours`}</option>)}</select><ErrorNote>{error}</ErrorNote></div>;
}

export function VisitActions({ id, status, arrived }: { id: string; status: string; arrived?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [eta, setEta] = useState("30");
  const next = NEXT[status as keyof typeof NEXT];
  if (!next) return null;
  const go = async (noCode = false) => {
    if (next[0] === "IN_PROGRESS" && !noCode && !/^\d{4}$/.test(code)) return setError("Please ask for the four-digit start code.");
    setBusy(true);
    setError("");
    try {
      let gps: { lat: number; lng: number } | undefined;
      if (next[0] === "IN_PROGRESS")
        gps = await new Promise((ok) => {
          if (!navigator.geolocation) return ok(undefined);
          // Check-in still works without location. The visit is then marked as having none.
          navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => ok(undefined), { timeout: 8000, enableHighAccuracy: true });
        });
      await call(`/api/bookings/${id}/status`, "PATCH", { status: next[0], gps, ...(next[0] === "EN_ROUTE" && { etaMin: Number(eta) }), ...(next[0] === "IN_PROGRESS" && !noCode && { code }) });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <div className="space-y-2">
      {status === "EN_ROUTE" && !arrived && <ActionButton url={`/api/bookings/${id}/arrived`} method="POST" className="btn btn-quiet min-h-14">I have arrived</ActionButton>}
      {next[0] === "EN_ROUTE" && <div><label className="label" htmlFor="va-eta">I will be there in about</label><select id="va-eta" className="field" value={eta} onChange={(e) => setEta(e.target.value)}>{ETA.map((m) => <option key={m} value={m}>{m < 60 ? `${m} minutes` : m === 60 ? "1 hour" : `${m / 60} hours`}</option>)}</select></div>}
      {next[0] === "IN_PROGRESS" && <div><label className="label" htmlFor="va-code">Start code from the member or family</label><input id="va-code" inputMode="numeric" autoComplete="off" maxLength={4} className="field font-mono text-2xl tracking-[0.3em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></div>}
      <button type="button" className="btn btn-primary min-h-16 w-full text-lg" disabled={busy} onClick={() => void go()}>{next[0] === "IN_PROGRESS" && <MapPin size={22} aria-hidden />}{busy ? "One moment" : next[1]}</button>
      {next[0] === "IN_PROGRESS" && <p className="text-sm text-muted">This records the time and your location once. <button type="button" className="link" disabled={busy} onClick={() => void go(true)}>They cannot give me the code</button></p>}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

export function Checklist({ id, items: initial, locked }: { id: string; items: { label: string; done: boolean }[]; locked: boolean }) {
  const [items, setItems] = useState(initial);
  const [error, setError] = useState("");
  useEffect(() => setItems(initial), [initial]);
  return (
    <div>
      <ErrorNote>{error}</ErrorNote>
      <ul className="divide-y divide-line">
        {items.map((it, i) => (
          <li key={it.label}>
            <label className="flex min-h-14 cursor-pointer items-center gap-3">
              <input
                type="checkbox" className="size-6 shrink-0 accent-teal" checked={it.done} disabled={locked}
                onChange={async (e) => {
                  const done = e.target.checked;
                  setItems((x) => x.map((y, j) => (j === i ? { ...y, done } : y)));
                  setError("");
                  try { await call(`/api/bookings/${id}/checklist`, "PATCH", { index: i, done }); }
                  catch (err) { setItems((x) => x.map((y, j) => (j === i ? { ...y, done: !done } : y))); setError((err as Error).message); }
                }}
              />
              {it.label}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
