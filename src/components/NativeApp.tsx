"use client";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { call } from "@/lib/client";
import { inApp, openOutside, refreshReminders, remindersOn, setReminders, stopReminders } from "@/lib/native";
import type { Slot } from "@/lib/reminder-times";
import { ErrorNote } from "./bits";

/** Papers open in the phone's own viewer. That viewer is not signed in, so it gets a link that works for 15 minutes. */
export function NativeLinks() {
  useEffect(() => {
    if (!inApp()) return;
    const on = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a"), path = a?.getAttribute("href");
      if (!path?.startsWith("/api/files/")) return;
      e.preventDefault();
      call<{ url: string }>(`${path}${path.includes("?") ? "&" : "?"}link=1`).then(({ url }) => openOutside(url)).catch((err: Error) => window.alert(err.message));
    };
    document.addEventListener("click", on, true);
    return () => document.removeEventListener("click", on, true);
  }, []);
  return null;
}

/** Only shows in the phone apps. */
export function PhoneReminders({ slots }: { slots: Slot[] }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const list = slots.join();
  useEffect(() => {
    if (!inApp()) return;
    setOn(remindersOn());
    refreshReminders(list ? (list.split(",") as Slot[]) : []).catch(() => {});
  }, [list]);
  if (on === null || (!on && !slots.length)) return null;
  return (
    <div className="mt-5 rounded-[18px] border-2 border-ink bg-sage p-4">
      <label className="flex cursor-pointer items-center gap-4"><Bell size={36} className="shrink-0 text-teal" aria-hidden /><span className="flex-1"><strong className="block text-[24px] leading-tight">Remind me on this phone</strong>At medicine times, even without internet</span>
        <input type="checkbox" role="switch" className="size-8 shrink-0 accent-teal" checked={on} onChange={async (e) => {
          const next = e.target.checked;
          setOn(next); setError("");
          try { await (next ? setReminders(slots) : stopReminders()); } catch (err) { setOn(!next); setError((err as Error).message); }
        }} />
      </label>
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}
