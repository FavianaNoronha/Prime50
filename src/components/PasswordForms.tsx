"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";

export function ForgotForm() {
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");
  if (state === "sent") return <p role="status">If there is an account with that email, a link is on its way. It works for one hour. Please look in your spam folder too.</p>;
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault(); setState("busy"); setError("");
      try { await call("/api/auth/forgot", "POST", { email: new FormData(e.currentTarget).get("email") }); setState("sent"); } catch (err) { setError((err as Error).message); setState("idle"); }
    }}>
      <div><label className="label" htmlFor="email">Email</label><input className="field" id="email" name="email" type="email" autoComplete="email" required /></div>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn btn-primary w-full" disabled={state === "busy"}>Send me a link</button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setError("");
      try { const { home } = await call<{ home: string }>("/api/auth/reset", "POST", { token, password: new FormData(e.currentTarget).get("password") }); location.replace(home); } catch (err) { setError((err as Error).message); setBusy(false); }
    }}>
      <div><label className="label" htmlFor="password">New password (at least 8 characters)</label><input className="field" id="password" name="password" type="password" minLength={8} autoComplete="new-password" required /></div>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn btn-primary w-full" disabled={busy}>Save and sign in</button>
    </form>
  );
}

export function DeleteForm({ role, demo, hasPassword }: { role: string; demo: boolean; hasPassword: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      if (!window.confirm("Delete this account for good? This cannot be undone.")) return;
      setBusy(true); setError("");
      try { await call("/api/account", "DELETE", { password: new FormData(e.currentTarget).get("password") ?? "" }); location.replace("/delete-account?done=1"); } catch (err) { setError((err as Error).message); setBusy(false); }
    }}>
      {demo && <p className="text-sm">Demo people cannot be deleted. Create your own account to try this.</p>}
      {hasPassword ? <div><label className="label" htmlFor="del-pw">Your password</label><input className="field" id="del-pw" name="password" type="password" autoComplete="current-password" required /></div> : <p>To be sure it is you, sign in again just before you do this.</p>}
      <ErrorNote>{error}</ErrorNote>
      <button className="btn btn-sos" disabled={busy}>{busy ? "Deleting" : role === "PAYER" ? "Delete my account and my family's records" : "Delete my account"}</button>
    </form>
  );
}
