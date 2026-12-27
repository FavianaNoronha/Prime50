"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";

export function NewCase({ topics, visits, visit }: { topics: readonly string[]; visits: { id: string; label: string }[]; visit?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  if (sent) return <div role="status" className="space-y-3 rounded-[14px] bg-sage p-4 text-lg"><p>Thank you for telling us. {sent}</p><button type="button" className="btn btn-quiet" onClick={() => setSent("")}>Tell us about something else</button></div>;
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setError("");
      const f = new FormData(e.currentTarget);
      try { setSent((await call<{ message: string }>("/api/cases", "POST", { topic: f.get("topic"), text: f.get("text"), ...(f.get("bookingId") && { bookingId: f.get("bookingId") }) })).message); router.refresh(); } catch (x) { setError((x as Error).message); }
      setBusy(false);
    }}>
      <div><label className="label" htmlFor="c-topic">What is it about?</label><select id="c-topic" name="topic" className="field">{topics.map((t) => <option key={t}>{t}</option>)}</select></div>
      {visits.length > 0 && <div><label className="label" htmlFor="c-visit">Which visit?</label><select id="c-visit" name="bookingId" className="field" defaultValue={visit ?? ""}><option value="">None of these</option>{visits.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></div>}
      <div><label className="label" htmlFor="c-text">What happened?</label><textarea id="c-text" name="text" className="field" rows={4} required minLength={5} maxLength={2000} /></div>
      <ErrorNote>{error}</ErrorNote><button className="btn btn-primary" disabled={busy}>{busy ? "Sending" : "Send"}</button>
    </form>
  );
}

export function CaseReply({ id, label, submit }: { id: string; label: string; submit: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <form className="mt-3 space-y-2" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(""); try { await call(`/api/cases/${id}`, "POST", { text }); setText(""); router.refresh(); } catch (x) { setError((x as Error).message); } setBusy(false); }}>
    <label className="label" htmlFor={`r-${id}`}>{label}</label><textarea id={`r-${id}`} className="field" rows={2} value={text} onChange={(e) => setText(e.target.value)} required minLength={2} maxLength={2000} /><ErrorNote>{error}</ErrorNote><button className="btn btn-primary" disabled={busy}>{submit}</button></form>;
}
export function CaseOwner({ id, owner, staff }: { id: string; owner: string | null; staff: { id: string; name: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  return <span><label className="sr-only" htmlFor={`o-${id}`}>Who has this case</label><select id={`o-${id}`} className="field w-auto max-w-full" value={owner ?? ""} onChange={async (e) => { setError(""); try { await call(`/api/cases/${id}`, "PATCH", { ownerId: e.target.value }); router.refresh(); } catch (x) { setError((x as Error).message); } }}><option value="" disabled>Nobody yet</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select><ErrorNote>{error}</ErrorNote></span>;
}
