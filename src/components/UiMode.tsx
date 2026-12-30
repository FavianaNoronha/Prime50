"use client";
import { useEffect, useState } from "react";

export type Mode = "family" | "senior";
const EVENT = "p50:mode";

/** The text size. It switches at once in the browser, then remembers the choice in the cookie, localStorage and the account. */
export function setUiMode(mode: Mode) {
  const html = document.documentElement;
  html.dataset.uiMode = mode;
  // Before sign-in, large text also brings the bigger speak buttons. After sign-in, whose screens these are is not up to the text size.
  if (html.dataset.signedIn === undefined) html.dataset.view = mode === "senior" ? "member" : "family";
  localStorage.setItem("p50_mode", mode);
  document.cookie = `p50_mode=${mode};path=/;max-age=31536000;samesite=lax`;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: mode }));
  void fetch("/api/user/ui-mode", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode }) }).catch(() => {});
}

export function useUiMode(initial: Mode = "family") {
  const [mode, setMode] = useState<Mode>(initial);
  useEffect(() => {
    setMode(document.documentElement.dataset.uiMode === "senior" ? "senior" : "family");
    const on = (e: Event) => setMode((e as CustomEvent<Mode>).detail);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return mode;
}

export function TextSize({ initial = "family" }: { initial?: Mode }) {
  const mode = useUiMode(initial);
  useEffect(() => {
    // Restores the choice if only the cookie was cleared.
    if (!document.cookie.includes("p50_mode=")) {
      const saved = localStorage.getItem("p50_mode");
      if (saved === "senior" || saved === "family") setUiMode(saved);
    }
  }, []);
  const pick = (m: Mode) => { if (m !== mode) setUiMode(m); };
  return (
    <div role="group" aria-label="Text size" className="flex w-fit rounded-[12px] border border-line bg-mist p-[3px]">
      {(["family", "senior"] as const).map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={mode === m}
          onClick={() => pick(m)}
          className={`min-h-[calc(var(--tap)-8px)] cursor-pointer whitespace-nowrap rounded-[9px] px-2 !text-[15px] font-semibold sm:px-3.5 ${mode === m ? "bg-teal text-white" : "text-ink-2 hover:bg-sage"}`}
        >
          {m === "family" ? "Normal" : "Large"}
        </button>
      ))}
    </div>
  );
}
