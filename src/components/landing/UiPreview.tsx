"use client";
import { useState } from "react";
import { CalendarPlus, LayoutGrid, PhoneCall, Pill, Siren, Sun } from "lucide-react";
import { BRAND } from "@/lib/catalog";

/** A scaled sample of both home screens, so visitors can compare before signing up. */
export function UiPreview() {
  const [who, setWho] = useState<"family" | "member">("family");
  const pick = (w: typeof who, label: string) => <button type="button" aria-pressed={who === w} className={`btn ${who === w ? "btn-primary" : "btn-quiet"}`} onClick={() => setWho(w)}>{label}</button>;
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <h2 className="display text-4xl sm:text-5xl">Your mother&rsquo;s screen is simpler than yours</h2>
        <p className="mt-4 max-w-prose text-ink-2">She sees today, four large buttons and an Emergency button that never moves. You see whether she is well, what needs you and the next visit. Both of you see the same visits and medicines.</p>
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Preview">{pick("family", "Your screen")}{pick("member", "Her screen")}</div>
      </div>
      <div className="mx-auto w-full max-w-[420px] rounded-[22px] bg-sage p-4 sm:p-6" aria-live="polite">
        {who === "family" ? (
          <div className="grid gap-3 text-[16px]">
            <div className="rounded-xl bg-white p-4"><p><strong>Meera is well.</strong> Checked in at 8:10 AM.</p><p className="mt-1"><strong>3 of 4</strong> medicines taken today</p></div>
            <div className="rounded-xl bg-[#ffeccb] p-4"><p className="font-semibold">Needs you</p><p>Telmisartan runs out in 6 days.</p></div>
            <div className="rounded-xl bg-white p-4"><p className="text-muted">Next visit</p><p className="font-semibold">Tomorrow, 10:00 AM</p><p>Sharmila S. takes her to the doctor</p></div>
          </div>
        ) : (
          <div className="grid gap-3 text-[20px] font-bold">
            <div className="rounded-xl border-2 border-[#111816] bg-white px-4 py-3"><p>Tomorrow, 10:00 AM</p><p className="flex items-center gap-2 font-normal"><Pill size={24} aria-hidden /> 1 medicine left today</p></div>
            <div className="flex min-h-[64px] items-center justify-center gap-3 rounded-xl bg-[#0a4d44] px-4 text-white"><Sun size={28} aria-hidden /> I am well today</div>
            <div className="flex min-h-[64px] items-center justify-center gap-3 rounded-xl border-2 border-[#111816] bg-white px-4"><CalendarPlus size={28} aria-hidden /> Book a helper</div>
            <div className="grid grid-cols-2 gap-3">{([[PhoneCall, `Call ${BRAND}`], [LayoutGrid, "More"]] as const).map(([Icon, t]) => <div key={t} className="flex min-h-[64px] items-center justify-center gap-2 rounded-xl border-2 border-[#111816] bg-white px-2 text-[18px]"><Icon size={24} aria-hidden /> {t}</div>)}</div>
            <div className="flex min-h-[64px] items-center justify-center gap-3 rounded-xl bg-[#991b1b] px-4 text-white"><Siren size={28} aria-hidden /> Emergency SOS</div>
          </div>
        )}
      </div>
    </div>
  );
}
