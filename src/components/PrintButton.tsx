"use client";
import { Printer, Share2 } from "lucide-react";
import { useState } from "react";

export function CardActions({ text }: { text: string }) {
  const [note, setNote] = useState("");
  return (
    <div className="only-family mt-3 flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-quiet" onClick={() => window.print()}><Printer size={18} aria-hidden /> Print or save as PDF</button>
      <button
        type="button" className="btn btn-quiet"
        onClick={async () => {
          try {
            if (navigator.share) await navigator.share({ title: "Prime50 member card", text });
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
  return <button type="button" className="btn btn-primary" onClick={() => window.print()}><Printer size={20} aria-hidden /> {children}</button>;
}
