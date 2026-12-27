"use client";
import { useState } from "react";
import { call } from "@/lib/client";

/** The second sign-in step. With `renew`, it removes the old phone instead. */
export function CodeForm({ renew = false }: { renew?: boolean }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ home: string; backup: string[] } | null>(null);
  if (done) return (
    <div className="space-y-4">
      <h2 className="font-semibold">Save your backup codes</h2>
      <p>If you lose your phone, each of these signs you in once. Write them down and keep them somewhere safe. They are not shown again.</p>
      <ul className="grid grid-cols-2 gap-2 font-mono" aria-label="Backup codes">{done.backup.map((c) => <li key={c}>{c}</li>)}</ul>
      <button type="button" className="btn btn-primary w-full" onClick={() => location.assign(done.home)}>I have saved them</button>
    </div>
  );
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          const r = await call<{ home: string; backup?: string[] }>("/api/auth/code", renew ? "DELETE" : "POST", Object.fromEntries(new FormData(e.currentTarget)));
          if (r.backup) return setDone({ home: r.home, backup: r.backup });
          location.assign(r.home);
        } catch (err) {
          setError((err as Error).message);
          setBusy(false);
        }
      }}
    >
      <div><label className="label" htmlFor="code">Code</label><input className="field" id="code" name="code" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} maxLength={20} required /></div>
      {error && <p role="alert" className="rounded-lg bg-sos-soft p-3 text-sm font-semibold text-sos">{error}</p>}
      <button className={`btn w-full ${renew ? "btn-quiet" : "btn-primary"}`} disabled={busy}>{busy ? "One moment" : renew ? "Remove this phone and sign out" : "Continue"}</button>
    </form>
  );
}
