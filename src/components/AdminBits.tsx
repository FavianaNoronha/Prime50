"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";

export function AssignForm({ bookingId, options, current }: { bookingId: string; options: { id: string; label: string }[]; current: string | null }) {
  const router = useRouter();
  const [pick, setPick] = useState(current ?? options[0]?.id ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!options.length) return <p className="text-sm font-semibold text-clay">No verified companion in this region.</p>;
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <select aria-label="Companion" className="field min-w-0" value={pick} onChange={(e) => setPick(e.target.value)}>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        <button type="button" className="btn btn-primary" disabled={busy || pick === current} onClick={async () => {
          setBusy(true); setError("");
          try { await call(`/api/bookings/${bookingId}/status`, "PATCH", { status: "ASSIGNED", companionId: pick }); router.refresh(); } catch (e) { setError((e as Error).message); }
          setBusy(false);
        }}>{current ? "Change" : "Assign"}</button>
      </div>
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

/** Like JsonForm, but keeps the server's reply on screen. Used where it holds a one-time password. */
export function SecretForm({ url, method = "POST", extra, children, submit }: { url: string; method?: string; extra?: Record<string, unknown>; children: ReactNode; submit: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (msg) return <div role="status" className="space-y-3 rounded-lg bg-sage p-4"><p className="break-words font-semibold">{msg}</p><p className="text-sm">Copy it now. It is not shown again.</p><button type="button" className="btn btn-quiet" onClick={() => { setMsg(""); router.refresh(); }}>Done</button></div>;
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setError("");
      try { setMsg((await call<{ message: string }>(url, method, { ...extra, ...Object.fromEntries(new FormData(e.currentTarget)) })).message); } catch (err) { setError((err as Error).message); }
      setBusy(false);
    }}>
      {children}<ErrorNote>{error}</ErrorNote><button className="btn btn-primary" disabled={busy}>{submit}</button>
    </form>
  );
}
