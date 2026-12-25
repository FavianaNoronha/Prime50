"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { Dialog } from "@/components/Dialog";

export function PartnerInquiry() {
  const [kind, setKind] = useState<"CORPORATE" | "HOSPITAL" | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");
  const open = (k: "CORPORATE" | "HOSPITAL") => { setState("idle"); setError(""); setKind(k); };
  return (
    <>
      <div className="grid gap-px overflow-hidden rounded-[14px] bg-line md:grid-cols-2">
        {([
          ["CORPORATE", "For HR teams", "Give employees a benefit they will use on a Tuesday: someone to take their father to the cardiologist. You get one code, a seat count and one invoice.", "Ask about employee seats"],
          ["HOSPITAL", "For discharge desks", "Send us the patient on the way home. We arrange the nurse, the physio and the follow-up escort for 15 or 30 days.", "Ask about recovery packs"],
        ] as const).map(([k, title, text, cta]) => (
          <div key={k} className="flex flex-col items-start bg-white p-6">
            <h3 className="display text-3xl">{title}</h3>
            <p className="mb-5 mt-2 max-w-prose text-ink-2">{text}</p>
            <button type="button" className="btn btn-quiet mt-auto" onClick={() => open(k)}>{cta}</button>
          </div>
        ))}
      </div>
      <Dialog open={!!kind} onClose={() => setKind(null)} title={kind === "HOSPITAL" ? "Recovery packs" : "Employee seats"}>
        {state === "sent" ? (
          <p role="status">Thank you. Your note is saved and our partnerships team will write back to you.</p>
        ) : (
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setState("busy");
              setError("");
              try {
                await call("/api/partner-inquiry", "POST", { ...Object.fromEntries(new FormData(e.currentTarget)), kind });
                setState("sent");
              } catch (err) {
                setError((err as Error).message);
                setState("idle");
              }
            }}
          >
            <div><label className="label" htmlFor="pi-org">{kind === "HOSPITAL" ? "Hospital" : "Company"}</label><input id="pi-org" name="organisation" className="field" required /></div>
            <div><label className="label" htmlFor="pi-name">Your name</label><input id="pi-name" name="contactName" className="field" autoComplete="name" required /></div>
            <div><label className="label" htmlFor="pi-email">Work email</label><input id="pi-email" name="email" type="email" className="field" autoComplete="email" required /></div>
            <div><label className="label" htmlFor="pi-msg">What do you need? (optional)</label><textarea id="pi-msg" name="message" rows={3} className="field" /></div>
            {error && <p role="alert" className="font-semibold text-sos">{error}</p>}
            <button className="btn btn-primary w-full" disabled={state === "busy"}>Send</button>
          </form>
        )}
      </Dialog>
    </>
  );
}
