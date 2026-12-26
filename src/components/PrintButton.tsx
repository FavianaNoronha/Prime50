"use client";
import { BRAND } from "@/lib/catalog";
import { Printer, Share2 } from "lucide-react";
import { useState } from "react";
import { inApp, openOutside } from "@/lib/native";

// The phone apps cannot print, so the page opens in the phone's browser, where the person signs in once.
const print = () => (inApp() ? void openOutside(location.href) : window.print());

export function CardActions({ text }: { text: string }) {
  const [note, setNote] = useState("");
  return (
    <div className="only-family mt-3 flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-quiet" onClick={print}><Printer size={18} aria-hidden /> Print or save as PDF</button>
      <button
        type="button" className="btn btn-quiet"
        onClick={async () => {
          try {
            if (navigator.share) await navigator.share({ title: `${BRAND} member card`, text });
            else { await navigator.clipboard.writeText(text); setNote("Card details copied"); }
          } catch { /* the person closed the share sheet */ }
        }}
      >
        <Share2 size={18} aria-hidden /> Share
      </button>
      <span role="status" className="text-sm text-muted">{note}</span>
    </div>
  );
}

export function PrintNow({ children }: { children: React.ReactNode }) {
  return <button type="button" className="btn btn-primary" onClick={print}><Printer size={20} aria-hidden /> {children}</button>;
}
