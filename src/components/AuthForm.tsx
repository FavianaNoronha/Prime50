"use client";
import { useState } from "react";
import { call } from "@/lib/client";

export function AuthForm({ kind, next }: { kind: "login" | "register"; next?: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const data = Object.fromEntries(new FormData(e.currentTarget));
        try {
          const { home } = await call<{ home: string }>(`/api/auth/${kind}`, "POST", data);
          location.assign(next ?? home);
        } catch (err) {
          setError((err as Error).message);
          setBusy(false);
        }
      }}
    >
      {kind === "register" && (
        <>
          <div><label className="label" htmlFor="name">Your name</label><input className="field" id="name" name="name" autoComplete="name" required /></div>
          <div>
            <label className="label" htmlFor="payerSegment">Who is this for?</label>
            <select className="field" id="payerSegment" name="payerSegment" defaultValue="INTER_STATE">
              <option value="INTER_STATE">A parent in another Indian city (pay in ₹)</option>
              <option value="NRI">A parent in India, I live abroad (pay in $)</option>
              <option value="SAME_CITY">A parent in my own city (pay in ₹)</option>
              <option value="SELF_PAYING">Me. I am 50 or over (pay in ₹)</option>
            </select>
          </div>
          <div><label className="label" htmlFor="phone">WhatsApp number (optional)</label><input className="field" id="phone" name="phone" type="tel" autoComplete="tel" /></div>
        </>
      )}
      <div><label className="label" htmlFor="email">Email</label><input className="field" id="email" name="email" type="email" autoComplete="email" required /></div>
      <div>
        <label className="label" htmlFor="password">Password{kind === "register" && " (at least 8 characters)"}</label>
        <input className="field" id="password" name="password" type="password" minLength={kind === "register" ? 8 : 1} autoComplete={kind === "register" ? "new-password" : "current-password"} required />
      </div>
      {error && <p role="alert" className="rounded-lg bg-sos-soft p-3 text-sm font-semibold text-sos">{error}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? "One moment" : kind === "login" ? "Sign in" : "Create account"}</button>
    </form>
  );
}
