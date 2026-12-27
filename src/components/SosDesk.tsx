import { Ambulance, Hospital, PhoneCall, Navigation } from "lucide-react";
import { fmtDate } from "@/lib/format";
import type { SosHelp } from "@/lib/nearby";
import { mapLink, wayLink } from "@/lib/zones";
import { ActionButton } from "./ActionButton";
import { PinsMap } from "./PinsMap";
import { BLUE, RED, TEAL } from "./map-colors";

const tel = (s: string) => `tel:${s.replace(/[^\d+]/g, "")}`;
const time = (t: { min: number; live: boolean }) => (t.live ? `${t.min} min with traffic now` : `roughly ${t.min} min, traffic not counted`);
const has = (v: boolean | null, what: string) => (v === null ? null : v ? what : `no ${what}`);

/** What the desk sees beside an open SOS. 108 and 112 come first, because they work even when nothing else here does. */
export function SosDesk({ id, name, address, help, note }: { note?: string; id: string; name: string; address: string; help: SosHelp | null }) {
  return (
    <div className="space-y-4 border-t border-line pt-4 md:col-span-2">
      <div className="flex flex-wrap gap-2"><a className="btn btn-sos" href="tel:108"><Ambulance size={20} aria-hidden /> Ambulance: 108</a><a className="btn btn-sos" href="tel:112"><PhoneCall size={20} aria-hidden /> All emergencies: 112</a><a className="btn btn-quiet" target="_blank" rel="noreferrer" href={help ? mapLink(help.at) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}><Navigation size={18} aria-hidden /> Open the place in Google Maps</a></div>
      {note && <p className="text-sm">{note}</p>}
      {!help ? <p className="rounded-lg bg-clay-soft p-3">There is no home pin and no position from the phone, so nearby hospitals and helpers cannot be listed. Please go by the address.</p> : (
        <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr_1fr]">
          <div className="space-y-2"><PinsMap label={`Map of ${name}, hospitals and helpers`} pins={[{ ...help.at, label: name, color: RED }, ...help.hospitals.map((h) => ({ ...h.at, label: h.name, color: BLUE })), ...help.helpers.map((h) => ({ ...h.at, label: h.name, color: TEAL }))]} /><p className="text-sm">{help.how}. <span className="font-semibold text-sos">Red</span> is {name}, <span className="font-semibold" style={{ color: BLUE }}>blue</span> hospitals, <span className="font-semibold text-teal">green</span> helpers.</p></div>
          <section aria-label="Nearest hospitals"><h3 className="mb-2 font-semibold text-muted">Nearest hospitals</h3>{help.hospitals.length ? <ul className="space-y-3">{help.hospitals.map((h) => (
            <li key={h.id} className="rounded-xl border border-line p-3"><p className="flex gap-2 font-semibold"><Hospital size={19} className="mt-0.5 shrink-0" aria-hidden /> {h.name}</p><p className="text-sm">{time(h.trip)}</p>
              {h.confirmed ? <p className="text-sm">We rang them on {fmtDate(h.confirmedAt!)}: {[has(h.icu, "ICU"), has(h.cath, "cath lab")].filter(Boolean).join(", ")}.</p> : <p className="text-sm font-semibold text-clay-deep">Not checked by us. Ask 108 where to go.</p>}
              <div className="mt-2 flex flex-wrap gap-2">{h.erPhone && <a className="btn btn-primary" href={tel(h.erPhone)}>Call emergency desk</a>}{h.ambulancePhone && <a className="btn btn-quiet" href={tel(h.ambulancePhone)}>Their ambulance</a>}<a className="btn btn-quiet" target="_blank" rel="noreferrer" href={wayLink(h.at, help.at)} aria-label={`Way from ${name} to ${h.name}`}>Way there</a></div></li>))}</ul> : <p>No hospital in this area is on our list yet. Call 108.</p>}</section>
          <section aria-label="Nearest helpers"><h3 className="mb-2 font-semibold text-muted">Nearest helpers</h3>{help.helpers.length ? <ul className="space-y-3">{help.helpers.map((h) => (
            <li key={h.id} className="rounded-xl border border-line p-3"><p className="font-semibold">{h.name}{h.busy && <span className="tag tag-clay ml-2">With someone else</span>}</p><p className="text-sm">{time(h.trip)}, from {h.now ? "where they are now" : "where they usually set out"}</p><div className="mt-2 flex flex-wrap gap-2"><ActionButton url={`/api/sos/${id}/helper`} method="POST" data={{ companionId: h.id }} className="btn btn-primary" confirm={`Ask ${h.name} to go to ${name} now?`}>Ask to go now</ActionButton><a className="btn btn-quiet" href={tel(h.phone)} aria-label={`Call ${h.name}`}>Call</a></div></li>))}</ul> : <p>No helper with a known starting place is free now.</p>}</section>
        </div>)}
    </div>
  );
}
