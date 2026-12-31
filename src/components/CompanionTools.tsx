"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Clock3, DoorClosed, LocateFixed, Siren } from "lucide-react";
import { OfflineError, call } from "@/lib/client";
import { Dialog } from "./Dialog";
import { ErrorNote } from "./bits";

type Gps = { lat: number; lng: number };
const where = () => new Promise<Gps | undefined>((ok) => {
  if (!navigator.geolocation) return ok(undefined);
  navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => ok(undefined), { timeout: 8000, enableHighAccuracy: true });
});

/** Shares the phone's position with the family until it is switched off, the page is closed or the visit ends. */
export function ShareLocation({ id, status, memberAgreed, member }: { id: string; status: string; memberAgreed: boolean; member: string }) {
  const [on, setOn] = useState(false);
  const [note, setNote] = useState("");
  const last = useRef(0);
  const allowed = status === "EN_ROUTE" || (status === "IN_PROGRESS" && memberAgreed);
  useEffect(() => {
    if (!on || !allowed) return;
    if (!navigator.geolocation) { setNote("This phone does not give its location."); setOn(false); return; }
    const w = navigator.geolocation.watchPosition(async (p) => {
      if (Date.now() - last.current < 15_000) return;
      last.current = Date.now();
      try { await call(`/api/bookings/${id}/location`, "POST", { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }); setNote("The family can see you on the map."); }
      catch (e) { if (e instanceof OfflineError) { last.current = 0; setNote("No signal. Sharing continues when it is back."); } else { setNote((e as Error).message); setOn(false); } }
    }, (e) => { setNote(e.code === 1 ? "Please allow location for this site in your browser." : "Looking for your position."); if (e.code === 1) setOn(false); }, { enableHighAccuracy: true, maximumAge: 10_000 });
    return () => navigator.geolocation.clearWatch(w);
  }, [on, allowed, id]);
  if (status !== "EN_ROUTE" && status !== "IN_PROGRESS") return null;
  if (!allowed) return <p className="flex gap-2 text-sm text-muted"><LocateFixed size={18} className="shrink-0" aria-hidden /> {member} has not agreed to be on the map, so your location is not shared during the visit.</p>;
  const stop = async () => { setOn(false); setNote("Stopped. Your position has been deleted."); await call(`/api/bookings/${id}/location`, "DELETE").catch(() => {}); };
  return (
    <section className="card p-4">
      <label className="flex cursor-pointer items-center justify-between gap-3"><span><strong className="flex items-center gap-2"><LocateFixed size={20} className="text-teal" aria-hidden /> Share my location</strong><span className="block text-sm text-muted">Keep this page open. Only your latest position is kept.</span></span><input type="checkbox" role="switch" className="size-7 shrink-0 accent-teal" checked={on} onChange={(e) => { if (e.target.checked) { last.current = 0; setNote("Looking for your position."); setOn(true); } else void stop(); }} /></label>
      {note && <p role="status" className="mt-2 text-sm">{note}</p>}
    </section>
  );
}

export function AskOvertime({ id, state }: { id: string; state: string | null }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (state === "REQUESTED") return <p className="flex gap-2 rounded-lg bg-clay-soft p-3"><Clock3 size={20} className="shrink-0 text-clay" aria-hidden /> We have asked the family about another half hour. Please wait for their answer.</p>;
  return (
    <div>
      <button type="button" className="btn btn-quiet w-full" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await call(`/api/bookings/${id}/extend`, "POST", {}); router.refresh(); } catch (e) { setError((e as Error).message); } setBusy(false); }}><Clock3 size={20} aria-hidden /> Running late: ask for half an hour more</button>
      {state === "APPROVED" && <p className="mt-1 text-sm font-semibold text-teal">The extra time was approved.</p>}
      {state === "DECLINED" && <p className="mt-1 text-sm font-semibold text-clay-deep">The family said no to the extra time. Please bring them home, or call our ops desk.</p>}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

export function RefusedAtDoor({ id, member }: { id: string; member: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" className="btn btn-quiet w-full" onClick={() => setOpen(true)}><DoorClosed size={20} aria-hidden /> {member} does not want to go</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="At the door">
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget), photo = f.get("photo");
          setBusy(true); setError("");
          try {
            const gps = await where();
            if (!gps) throw new Error("We need your location to record that you arrived. Please allow it and try again.");
            const form = new FormData();
            form.set("data", JSON.stringify({ gps, note: String(f.get("note") ?? "").trim() || undefined }));
            if (photo instanceof File && photo.size) form.set("photo", photo);
            await call(`/api/bookings/${id}/refused`, "POST", form);
            setOpen(false); router.refresh();
          } catch (err) { setError((err as Error).message); }
          setBusy(false);
        }}>
          <p>Be kind, and do not press them. We will tell the family straight away so they can talk to {member} with you.</p>
          <div><label className="label" htmlFor="rf-note">What happened?</label><textarea id="rf-note" name="note" className="field" rows={3} maxLength={500} placeholder="Says the knee hurts today and wants to rest" /></div>
          <div><label className="label" htmlFor="rf-photo">Photo of the door or gate (not of {member})</label><input id="rf-photo" name="photo" type="file" accept="image/*" capture="environment" className="field" /></div>
          <p className="text-sm text-muted">Add a note or a photo. This also records where you are.</p>
          <ErrorNote>{error}</ErrorNote>
          <button className="btn btn-primary" disabled={busy}>{busy ? "One moment" : "Tell the family"}</button>
        </form>
      </Dialog>
    </>
  );
}

export function Escalate({ id, member }: { id: string; member: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" className="btn btn-sos w-full" onClick={() => setOpen(true)}><Siren size={20} aria-hidden /> Medical emergency</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Medical emergency">
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          const reason = String(new FormData(e.currentTarget).get("reason"));
          setBusy(true); setError("");
          try { await call(`/api/bookings/${id}/escalate-emergency`, "POST", { reason, gps: await where() }); setOpen(false); router.refresh(); } catch (err) { setError((err as Error).message); }
          setBusy(false);
        }}>
          <p className="text-lg"><strong>If {member} is in danger, call 112 first.</strong> <a href="tel:112" className="btn btn-sos mt-2 w-full">Call 112</a></p>
          <p>This tells the family, our emergency desk and the preferred hospital, and opens the emergency papers for you.</p>
          <div><label className="label" htmlFor="es-why">What happened?</label><input id="es-why" name="reason" className="field" required minLength={3} maxLength={200} placeholder="Chest pain and sweating" /></div>
          <ErrorNote>{error}</ErrorNote>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Sending" : "Send the alert now"}</button>
        </form>
      </Dialog>
    </>
  );
}
