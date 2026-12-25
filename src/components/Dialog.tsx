"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** Native <dialog>: focus trapping, Escape and the backdrop come from the browser. */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-[16px] bg-white p-0 text-ink backdrop:bg-ink/55">
      {open && (
        <div className="p-5">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 className="display text-3xl">{title}</h2>
            <button type="button" className="btn btn-quiet !px-3" onClick={onClose} aria-label="Close"><X size={20} aria-hidden /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
