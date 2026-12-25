"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";

/** The member's own yes. Family members can only switch it off, unless the member types their name here. */
export function WellnessSwitch({ parentId, on, name, isMember, hasLogin }: { parentId: string; on: boolean; name: string; isMember: boolean; hasLogin: boolean }) {
  const router = useRouter();
  const [agreedBy, setAgreedBy] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = async (optIn: boolean) => {
    if (!optIn && !window.confirm("Switch off Voice Wellness? The measurements kept so far will be deleted.")) return;
    setBusy(true); setError("");
    try { await call(`/api/parents/${parentId}/voice-wellness`, "PATCH", { optIn, agreedBy: agreedBy || undefined }); router.refresh(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  if (on) return <div className="mt-3"><button type="button" role="switch" aria-checked className="btn btn-quiet" disabled={busy} onClick={() => void set(false)}>Switch off and delete</button><ErrorNote>{error}</ErrorNote></div>;
  if (!isMember && hasLogin) return <p className="mt-3 rounded-lg bg-sage p-3">Only {name} can switch this on, from their own login under Health vault.</p>;
  return (
    <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); void set(true); }}>
      {!isMember && <div><label className="label" htmlFor="vw-name">{name} types their name to agree</label><input id="vw-name" className="field max-w-sm" required minLength={2} value={agreedBy} onChange={(e) => setAgreedBy(e.target.value)} /></div>}
      <ErrorNote>{error}</ErrorNote>
      <button role="switch" aria-checked={false} className="btn btn-primary" disabled={busy}>I agree, switch it on</button>
    </form>
  );
}
