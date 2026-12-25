"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, Moon, Sun, Sunrise } from "lucide-react";
import { sendOrKeep } from "@/lib/outbox";
import { SLOTS, SLOT_LABEL } from "@/lib/catalog";
import type { MedView } from "@/lib/meds";

const ICON = { MORNING: Sunrise, AFTERNOON: Sun, EVENING: Moon };

/** The daily pill list. Ticks show at once and save in the background. Offline ticks are kept and sent later. */
export function MedList({ meds: initial, big }: { meds: MedView[]; big?: boolean }) {
  const [meds, setMeds] = useState(initial);
  const [error, setError] = useState("");
  const router = useRouter();
  useEffect(() => setMeds(initial), [initial]);

  const toggle = async (m: MedView) => {
    const set = (taken: boolean) => setMeds((all) => all.map((x) => (x.id === m.id ? { ...x, taken } : x)));
    set(!m.taken);
    setError("");
    try {
      const how = await sendOrKeep(`/api/medications/${m.id}/toggle-taken`, "PATCH", { taken: !m.taken });
      if (how === "sent") router.refresh();
    } catch (e) {
      set(m.taken);
      setError((e as Error).message);
    }
  };

  if (!meds.length) return <p className="text-muted">No medicines on the list yet.</p>;
  return (
    <div className={big ? "space-y-5" : "space-y-4"}>
      {error && <p role="alert" className="font-semibold text-sos">{error}</p>}
      {SLOTS.filter((s) => meds.some((m) => m.slot === s)).map((s) => {
        const Icon = ICON[s];
        return (
          <section key={s} aria-label={SLOT_LABEL[s]} className={big ? "card p-4" : ""}>
            <h3 className={`mb-2 flex items-center gap-2 font-bold ${big ? "text-[28px]" : "text-sm text-muted"}`}><Icon size={big ? 32 : 17} aria-hidden /> {SLOT_LABEL[s]}</h3>
            <ul className={big ? "space-y-4" : "divide-y divide-line"}>
              {meds.filter((m) => m.slot === s).map((m) => (
                <li key={m.id} className={big ? "" : "flex items-center gap-3 py-2"}>
                  <div className="min-w-0 flex-1">
                    <p className={big ? "text-[24px] font-bold" : "font-semibold"}>{m.name} <span className={big ? "" : "font-mono text-sm font-normal"}>{m.dosage}</span></p>
                    {m.instructions && <p className={big ? "" : "text-sm text-muted"}>{m.instructions}</p>}
                    {m.changed && <p className="tag tag-clay mt-1 !whitespace-normal">{m.changeNote ?? "Changed recently"}</p>}
                  </div>
                  <button
                    type="button" aria-pressed={m.taken} aria-label={`${m.name} ${m.dosage}, ${SLOT_LABEL[s]}: ${m.taken ? "taken" : "not taken yet"}`}
                    onClick={() => void toggle(m)}
                    className={big ? `btn mt-2 min-h-[68px] w-full text-[22px] ${m.taken ? "bg-sage text-ink" : "btn-primary"}` : `btn shrink-0 !px-3 ${m.taken ? "bg-sage text-ink" : "btn-quiet"}`}
                  >
                    {m.taken ? <><Check size={big ? 28 : 18} aria-hidden /> Taken</> : big ? "I took this" : "Mark taken"}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
