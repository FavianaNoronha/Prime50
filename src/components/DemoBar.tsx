"use client";
import { useState } from "react";
import { call } from "@/lib/client";

const PEOPLE: [string, string][] = [
  ["rohan@demo.prime50.in", "Rohan: son in Bengaluru, mother in Mangalore"],
  ["clara@demo.prime50.in", "Clara: daughter in London, parents in Goa"],
  ["neha@demo.prime50.in", "Neha: Rohan's sister, invited to his family circle"],
  ["ananya@demo.prime50.in", "Ananya: daughter in Hyderabad, same city"],
  ["suresh@demo.prime50.in", "Col. Suresh: pays for himself, Udupi"],
  ["meera@demo.prime50.in", "Meera, 68: member, on their own phone"],
  ["sharmila@demo.prime50.in", "Sharmila: care companion, Mangalore"],
  ["nithin@demo.prime50.in", "Nithin: care companion, Udupi"],
  ["lakshmi@demo.prime50.in", "Lakshmi: nurse, Hyderabad"],
  ["savio@demo.prime50.in", "Savio: care companion, Goa"],
  ["admin@demo.prime50.in", "Ops desk: admin and dispatch"],
  ["hospital@demo.prime50.in", "Hospital discharge desk"],
  ["hr@demo.prime50.in", "Company HR: benefit seats"],
];

export function DemoBar({ currentEmail }: { currentEmail: string | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="bg-ink px-4 py-1.5 text-[14px] text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1">
        <label htmlFor="demo-as" className="font-semibold">Demo: view as</label>
        <select
          id="demo-as" disabled={busy} value={currentEmail ?? ""}
          className="min-h-9 min-w-0 max-w-full flex-1 rounded-md border border-white/40 bg-ink px-2 text-white sm:flex-none"
          onChange={async (e) => {
            setBusy(true);
            setError("");
            try {
              const { home } = await call<{ home: string }>("/api/auth/demo-switch", "POST", { email: e.target.value });
              location.assign(home);
            } catch (err) {
              setError((err as Error).message);
              setBusy(false);
            }
          }}
        >
          <option value="" disabled>Choose a person</option>
          {currentEmail && !PEOPLE.some(([e]) => e === currentEmail) && <option value={currentEmail}>{currentEmail}</option>}
          {PEOPLE.map(([email, label]) => <option key={email} value={email}>{label}</option>)}
        </select>
        <span className="hidden text-white/80 md:inline">Sample families. No real calls, messages or payments go out.</span>
        {error && <span role="alert">{error}</span>}
      </div>
    </div>
  );
}
