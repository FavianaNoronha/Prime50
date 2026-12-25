"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { REGIONS_SERVED, ROLES, TOPICS } from "@/lib/site";
import { ErrorNote } from "./bits";

export function EnquiryForm({ kind, name = "", email = "" }: { kind: "CONTACT" | "CAREER"; name?: string; email?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");
  const job = kind === "CAREER";
  if (state === "sent") return <p role="status" className="rounded-[14px] bg-sage p-4 text-lg">{job ? "Thank you. Your application is with our team. We will write to you either way." : "Thank you. Your message is with our team, and we will write back to you."}</p>;
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault();
      setState("busy"); setError("");
      const f = new FormData(e.currentTarget), cv = f.get("cv");
      const data: Record<string, unknown> = { kind };
      for (const [k, v] of f.entries()) if (typeof v === "string" && v.trim()) data[k] = v;
      const out = new FormData();
      out.set("data", JSON.stringify(data));
      if (cv instanceof File && cv.size) out.set("cv", cv);
      try { await call("/api/enquiries", "POST", out); setState("sent"); } catch (err) { setError((err as Error).message); setState("idle"); }
    }}>
      <div><label className="label" htmlFor="en-topic">{job ? "Which role?" : "What is it about?"}</label><select id="en-topic" name="topic" className="field">{(job ? ROLES.map((r) => r.id) : TOPICS).map((t) => <option key={t}>{t}</option>)}</select></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="en-name">Your name</label><input id="en-name" name="name" className="field" autoComplete="name" defaultValue={name} required /></div>
        <div><label className="label" htmlFor="en-email">Email</label><input id="en-email" name="email" type="email" className="field" autoComplete="email" defaultValue={email} required /></div>
        <div><label className="label" htmlFor="en-phone">Phone (optional)</label><input id="en-phone" name="phone" type="tel" className="field" autoComplete="tel" /></div>
        {job && <div><label className="label" htmlFor="en-city">Where would you work?</label><select id="en-city" name="city" className="field">{REGIONS_SERVED.map((c) => <option key={c}>{c}</option>)}</select></div>}
      </div>
      {job && <div><label className="label" htmlFor="en-lang">Languages you speak</label><input id="en-lang" name="languages" className="field" placeholder="Konkani, Kannada, English" required /></div>}
      <div><label className="label" htmlFor="en-msg">{job ? "Your training and experience" : "Your message"}</label><textarea id="en-msg" name="message" rows={5} className="field" maxLength={2000} required />{job && <p className="mt-1 text-sm text-muted">Please do not send Aadhaar or bank details here. We ask for those later, in person.</p>}</div>
      {job && <div><label className="label" htmlFor="en-cv">CV, as a PDF or photo (optional)</label><input id="en-cv" name="cv" type="file" accept="application/pdf,image/*" className="field" /></div>}
      <div className="hidden" aria-hidden><label htmlFor="en-web">Leave this empty</label><input id="en-web" name="website" tabIndex={-1} autoComplete="off" /></div>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn btn-primary" disabled={state === "busy"}>{state === "busy" ? "Sending" : job ? "Send application" : "Send message"}</button>
    </form>
  );
}
