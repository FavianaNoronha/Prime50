"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";

export function PaperCheck({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const send = async (ok: boolean) => { setError(""); try { await call(`/api/admin/papers/${id}`, "PATCH", { ok, note: ok ? undefined : note }); router.refresh(); } catch (e) { setError((e as Error).message); } };
  return <div className="space-y-2"><button type="button" className="btn btn-primary" onClick={() => void send(true)} aria-label={`Accept: ${name}`}>Looks right</button>
    <details><summary className="link cursor-pointer">Something is wrong</summary><div className="mt-2 space-y-2"><label className="label" htmlFor={`pc-${id}`}>What should they fix? They will read this.</label><input id={`pc-${id}`} className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /><button type="button" className="btn btn-quiet" onClick={() => void send(false)}>Ask for it again</button></div></details><ErrorNote>{error}</ErrorNote></div>;
}
