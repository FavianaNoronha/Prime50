"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CloudOff } from "lucide-react";
import { OUTBOX_EVENT, flush, waiting } from "@/lib/outbox";

/** Tells the person their tap is safe, and sends it when the internet returns. */
export function Outbox() {
  const [left, setLeft] = useState(0);
  const router = useRouter();
  useEffect(() => {
    const count = () => setLeft(waiting());
    const go = async () => { if (waiting() && navigator.onLine && (await flush())) router.refresh(); };
    count();
    void go();
    window.addEventListener(OUTBOX_EVENT, count);
    window.addEventListener("online", go);
    const t = setInterval(go, 15_000);
    return () => { window.removeEventListener(OUTBOX_EVENT, count); window.removeEventListener("online", go); clearInterval(t); };
  }, [router]);
  if (!left) return null;
  return <p role="status" className="no-print flex items-center justify-center gap-2 bg-clay-soft px-4 py-2 text-center font-semibold"><CloudOff size={20} className="shrink-0" aria-hidden /> No internet. Saved on this phone, and it will send by itself.</p>;
}
