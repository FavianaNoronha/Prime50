"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { call } from "@/lib/client";
import { ActionButton } from "./ActionButton";
import { ErrorNote } from "./bits";

const NEXT = { ASSIGNED: ["EN_ROUTE", "I am on my way"], EN_ROUTE: ["IN_PROGRESS", "Check in here"], IN_PROGRESS: ["COMPLETED", "Finish: member is safe at home"] } as const;

export function VisitActions({ id, status, arrived }: { id: string; status: string; arrived?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const next = NEXT[status as keyof typeof NEXT];
  if (!next) return null;
  const go = async () => {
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
      await call(`/api/bookings/${id}/status`, "PATCH", { status: next[0], gps });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <div className="space-y-2">
      {status === "EN_ROUTE" && !arrived && <ActionButton url={`/api/bookings/${id}/arrived`} method="POST" className="btn btn-quiet min-h-14">I have arrived</ActionButton>}
      <button type="button" className="btn btn-primary min-h-16 w-full text-lg" disabled={busy} onClick={() => void go()}>{next[0] === "IN_PROGRESS" && <MapPin size={22} aria-hidden />}{busy ? "One moment" : next[1]}</button>
      {next[0] === "IN_PROGRESS" && <p className="text-sm text-muted">This records the time and your location once.</p>}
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
