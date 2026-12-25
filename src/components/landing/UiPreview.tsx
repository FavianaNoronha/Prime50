"use client";
import { useState } from "react";
import { CalendarHeart, Mic, Pill, ShieldAlert, Siren } from "lucide-react";
import { setUiMode, type Mode } from "@/components/UiMode";

/** A scaled sample of both screens, so visitors can compare before signing up. */
export function UiPreview() {
  const [mode, setMode] = useState<Mode>("family");
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <h2 className="display text-4xl sm:text-5xl">One app, two ways to see it</h2>
        <p className="mt-4 max-w-prose text-ink-2">You want charts, dates and receipts. Your mother wants big buttons and someone to talk to. One tap switches the whole app, and both of you see the same visits and medicines.</p>
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Preview">
          <button type="button" aria-pressed={mode === "family"} className={`btn ${mode === "family" ? "btn-primary" : "btn-quiet"}`} onClick={() => setMode("family")}>Family Mode</button>
          <button type="button" aria-pressed={mode === "senior"} className={`btn ${mode === "senior" ? "btn-primary" : "btn-quiet"}`} onClick={() => setMode("senior")}>50+ Easy Mode</button>
        </div>
        <button type="button" className="link mt-4 cursor-pointer text-left" onClick={() => setUiMode(document.documentElement.dataset.uiMode === "senior" ? "family" : "senior")}>Switch this whole page instead</button>
      </div>
      <div className="mx-auto w-full max-w-[540px] rounded-[22px] bg-sage p-4 sm:p-6" aria-live="polite">
        {mode === "family" ? (
          <div className="grid gap-3 text-[14px] sm:grid-cols-2">
            <div className="rounded-xl bg-white p-4 sm:col-span-2">
              <p className="text-muted">Next visit</p>
              <p className="font-semibold">Mum, KMC Attavar, tomorrow 10:00 AM</p>
              <p className="text-muted">Sharmila S., speaks Tulu and Konkani</p>
            </div>
            <div className="rounded-xl bg-white p-4">
              <p className="text-muted">Blood pressure</p>
              <p className="font-mono text-[20px] font-semibold">130/82</p>
              <svg viewBox="0 0 120 34" className="mt-2 w-full" aria-hidden><polyline points="2,20 20,17 38,11 56,8 74,5 92,17 118,27" fill="none" stroke="#0F6A5E" strokeWidth="2" /></svg>
            </div>
            <div className="rounded-xl bg-white p-4">
              <p className="text-muted">Medicines today</p>
              <p className="font-mono text-[20px] font-semibold">3 of 4</p>
              <p className="mt-2 text-[#7a3517]">Telmisartan: 6 days left</p>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 text-[20px] font-bold">
            <div className="flex min-h-[72px] items-center gap-4 rounded-xl bg-[#0a4d44] px-5 text-white"><Mic size={32} aria-hidden /> Talk to your helper</div>
            {([[CalendarHeart, "Your next visit"], [Pill, "Today's medicines"], [ShieldAlert, "Check a suspicious call"]] as const).map(([Icon, t]) => (
              <div key={t} className="flex min-h-[64px] items-center gap-4 rounded-xl border-2 border-[#111816] bg-white px-5"><Icon size={30} aria-hidden /> {t}</div>
            ))}
            <div className="flex min-h-[72px] items-center gap-4 rounded-xl bg-[#991b1b] px-5 text-white"><Siren size={32} aria-hidden /> Emergency SOS</div>
          </div>
        )}
      </div>
    </div>
  );
}
