"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export type Mode = "family" | "senior";
const EVENT = "p50:mode";

/** Switches at once in the browser, then remembers the choice in the cookie, localStorage and the account. */
export function setUiMode(mode: Mode) {
  document.documentElement.dataset.uiMode = mode;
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

export function UiModeToggle({ initial, signedIn }: { initial: Mode; signedIn: boolean }) {
  const mode = useUiMode(initial);
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    // Restores the choice if only the cookie was cleared.
    if (!document.cookie.includes("p50_mode=")) {
      const saved = localStorage.getItem("p50_mode");
      if (saved === "senior" || saved === "family") setUiMode(saved);
    }
  }, []);
  const pick = (m: Mode) => {
    if (m === mode) return;
    setUiMode(m);
    if (signedIn && m === "family" && path === "/parent") router.push("/dashboard");
    else window.scrollTo({ top: 0 });
  };
  return (
    <div role="group" aria-label="Screen style" className="flex rounded-[12px] border border-line bg-mist p-[3px]">
      {(["family", "senior"] as const).map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={mode === m}
          onClick={() => pick(m)}
          className={`min-h-[calc(var(--tap)-8px)] cursor-pointer whitespace-nowrap rounded-[9px] px-2.5 text-sm font-semibold sm:px-3.5 ${mode === m ? "bg-teal text-white" : "text-ink-2 hover:bg-sage"}`}
        >
          {m === "family" ? "Family" : "50+ Easy"}
        </button>
      ))}
    </div>
  );
}
