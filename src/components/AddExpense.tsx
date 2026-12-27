"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { money } from "@/lib/format";
import { SPEND_CAP_INR } from "@/lib/rides";
import { ErrorNote } from "./bits";

export function AddExpense({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      const el = e.currentTarget, f = new FormData(el), receipt = f.get("receipt"), form = new FormData();
      form.set("data", JSON.stringify({ what: f.get("what"), amountInr: f.get("amountInr") }));
      if (receipt instanceof File && receipt.size) form.set("receipt", receipt);
      setBusy(true); setError("");
      try { await call(`/api/bookings/${bookingId}/expenses`, "POST", form); el.reset(); router.refresh(); } catch (err) { setError((err as Error).message); }
      setBusy(false);
    }}>
      <div className="grid gap-3 sm:grid-cols-[1fr_9rem]"><div><label className="label" htmlFor="ex-what">What did you pay for?</label><input id="ex-what" name="what" className="field" required minLength={2} maxLength={120} placeholder="Medicines at the hospital pharmacy" list="ex-kinds" /><datalist id="ex-kinds"><option value="Cab fare" /><option value="Auto fare" /></datalist></div><div><label className="label" htmlFor="ex-amt">Rupees</label><input id="ex-amt" name="amountInr" type="number" inputMode="numeric" min={1} max={50000} step={1} className="field font-mono" required /></div></div>
      <div><label className="label" htmlFor="ex-rec">Photo of the receipt</label><input id="ex-rec" name="receipt" required type="file" accept="image/*,application/pdf" capture="environment" className="field" /></div>
      <p className="text-sm text-muted">Up to {money(SPEND_CAP_INR, "INR")} a visit, at the exact price. For a cab or auto, a screenshot of the finished trip is fine. Ask the family to pay bigger bills directly.</p>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn btn-quiet" disabled={busy}>{busy ? "Saving" : "Add spending"}</button>
    </form>
  );
}
