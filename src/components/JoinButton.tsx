"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";

export function JoinButton({ code }: { code: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return <div className="space-y-3"><button type="button" className="btn btn-primary" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { location.assign((await call<{ home: string }>("/api/family/join", "POST", { code })).home); } catch (e) { setError((e as Error).message); setBusy(false); } }}>Join the circle</button><ErrorNote>{error}</ErrorNote></div>;
}
