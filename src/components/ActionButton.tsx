"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { call } from "@/lib/client";

/** A button that calls an API, shows any error beside itself, then refreshes the page's data. */
export function ActionButton({ url, method = "PATCH", data, children, className = "btn btn-quiet", confirm, then }: { url: string; method?: string; data?: unknown; children: ReactNode; className?: string; confirm?: string; then?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button" className={className} disabled={busy}
        onClick={async () => {
          if (confirm && !window.confirm(confirm)) return;
          setBusy(true);
          setError("");
          try {
            await call(url, method, data);
            if (then) router.push(then);
            router.refresh();
          } catch (e) {
            setError((e as Error).message);
          }
          setBusy(false);
        }}
      >
        {children}
      </button>
      {error && <span role="alert" className="max-w-64 text-sm font-semibold text-sos">{error}</span>}
    </span>
  );
}
