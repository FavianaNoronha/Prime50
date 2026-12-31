"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";

export function MakePayouts({ upTo }: { upTo: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return <div className="text-right"><button type="button" className="btn btn-primary" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { setNote((await call<{ message: string }>("/api/admin/payouts", "POST")).message); router.refresh(); } catch (e) { setError((e as Error).message); } setBusy(false); }}>Prepare payouts up to {upTo}</button>{note && <p role="status" className="mt-2 max-w-sm text-sm">{note}</p>}<ErrorNote>{error}</ErrorNote></div>;
}

type Bank = { kind: "UPI"; holder: string; upi: string } | { kind: "BANK"; holder: string; account: string; ifsc: string };
export function PayoutRow({ id, hint }: { id: string; hint: string }) {
  const router = useRouter();
  const [bank, setBank] = useState<Bank | null>(null);
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const run = async (fn: () => Promise<void>) => { setError(""); try { await fn(); } catch (e) { setError((e as Error).message); } };
  return (
    <div className="space-y-3">
      {bank ? <p className="rounded-lg bg-sage p-3 font-mono text-sm">{bank.holder}<br />{bank.kind === "UPI" ? bank.upi : <>{bank.account}<br />{bank.ifsc}</>}</p> : <button type="button" className="btn btn-quiet" onClick={() => run(async () => setBank((await call<{ bank: Bank }>(`/api/admin/payouts/${id}`, "POST")).bank))}>Show details ({hint})</button>}
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { await call(`/api/admin/payouts/${id}`, "PATCH", { reference }); router.refresh(); }); }}>
        <div className="min-w-0 flex-1 basis-40"><label className="label" htmlFor={`p-${id}`}>Reference from your bank</label><input id={`p-${id}`} className="field" value={reference} onChange={(e) => setReference(e.target.value)} required minLength={4} maxLength={60} /></div><button className="btn btn-primary">Mark as sent</button></form>
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}
