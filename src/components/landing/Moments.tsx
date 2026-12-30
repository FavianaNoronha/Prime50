import type { Switches } from "@/lib/features";

/** Three small still lifes for the days between visits. */
const Art = ({ children }: { children: React.ReactNode }) => <svg viewBox="0 0 320 200" className="block w-full" aria-hidden focusable="false">{children}</svg>;
const Chai = () => (
  <Art><rect width="320" height="200" fill="#ffd27a" /><circle cx="236" cy="70" r="44" fill="#fff0bf" /><rect y="146" width="320" height="54" fill="#c4532f" /><rect y="146" width="320" height="8" fill="#d5653c" />
    <path d="M168 146 190 58" stroke="#4a4a4a" strokeWidth="4" /><rect x="48" y="66" width="140" height="82" rx="12" fill="#a61b1b" /><rect x="48" y="126" width="140" height="22" rx="10" fill="#7f1212" /><circle cx="90" cy="102" r="27" fill="#fff0d2" /><circle cx="90" cy="102" r="17" fill="#d9b06a" /><path d="M128 80h48v18h-48Z" fill="#fff0d2" /><path d="M152 80v18" stroke="#a61b1b" strokeWidth="3" /><circle cx="140" cy="118" r="8" fill="#f2b13c" /><circle cx="166" cy="118" r="8" fill="#f2b13c" />
    <path d="M216 96h48l-8 60h-32Z" fill="#c98343" /><path d="M216 96h48l-2 14h-44Z" fill="#fff6e0" /><path d="M228 100l6 50" stroke="#e4aa70" strokeWidth="6" /><path d="M230 84q-9-14 0-24t0-20M250 84q-9-14 0-24t0-20" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" /></Art>
);
const Tape = () => (
  <Art><rect width="320" height="200" fill="#46ada3" /><path d="M0 150Q80 120 160 150T320 150V200H0Z" fill="#0f6a5e" /><g transform="rotate(-6 160 100)"><rect x="66" y="42" width="188" height="118" rx="12" fill="#0a3b34" /><rect x="66" y="42" width="188" height="110" rx="12" fill="#17554b" /><rect x="82" y="56" width="156" height="66" rx="6" fill="#fff6e0" /><path d="M94 70h132" stroke="#c2336a" strokeWidth="5" strokeLinecap="round" /><rect x="106" y="82" width="108" height="32" rx="16" fill="#0a3b34" />{[124, 196].map((x) => <g key={x}><circle cx={x} cy="98" r="12" fill="#fff" /><circle cx={x} cy="98" r="5" fill="#0a3b34" /></g>)}<path d="M108 152l10-20h84l10 20Z" fill="#0a3b34" /></g></Art>
);
const Paper = () => (
  <Art><rect width="320" height="200" fill="#f4a9bf" /><rect x="70" y="-10" width="180" height="220" rx="14" fill="#fffaf0" /><rect x="236" y="-10" width="14" height="220" fill="#eadfca" /><g transform="rotate(3 160 100)"><rect x="100" y="34" width="116" height="142" fill="#d8c9a6" transform="translate(4 5)" /><rect x="100" y="34" width="116" height="142" fill="#fdf8ea" /><path d="M112 50h92" stroke="#1c1712" strokeWidth="9" /><path d="M112 62h92" stroke="#1c1712" strokeWidth="2" /><path d="M112 78h56M112 90h48M112 102h56" stroke="#8a7a60" strokeWidth="4" /><path d="M112 116h92v44h-92ZM112 131h92M112 146h92M135 116v44M158 116v44M181 116v44" fill="none" stroke="#0f6a5e" strokeWidth="2.500" /><rect x="178" y="74" width="26" height="30" fill="#0f6a5e" /></g><circle cx="140" cy="34" r="11" fill="#a61b1b" /><circle cx="137" cy="31" r="4" fill="#e06a5a" /></Art>
);
const Pills = () => (
  <Art><rect width="320" height="200" fill="#a9dcd8" /><rect y="150" width="320" height="50" fill="#0f6a5e" /><rect x="44" y="78" width="232" height="76" rx="12" fill="#fff" /><path d="M121 78v76M199 78v76" stroke="#cddbd3" strokeWidth="4" /><circle cx="82" cy="118" r="17" fill="#f5b941" /><circle cx="160" cy="118" r="17" fill="#c4532f" /><circle cx="238" cy="118" r="17" fill="none" stroke="#8a9a93" strokeWidth="4" strokeDasharray="6 6" /><path d="M74 118l6 7 11-14M152 118l6 7 11-14" fill="none" stroke="#111816" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></Art>
);
const ITEMS = [
  [Chai, "Morning Chai & Radio", "The day's weather, medicines and visits, read aloud. One tap tells you the chai is on and all is well.", "radio"],
  [Chai, "I am well today", "One tap in the morning tells you all is well. If they usually tap and one day do not, our team calls them.", "no-radio"],
  [Pills, "Medicines, ticked off", "They tick each one as they take it. You can ask to be told when one is missed.", null],
  [Tape, "Yaadein voice postcards", "A new question each week. They answer in their own language, and you keep the recording.", "yaadein"],
  [Paper, "The Sunday Fridge Gazette", "The week on one large-print sheet, with a code that calls you when it is scanned.", "gazette"],
] as const;
export const Moments = ({ on }: { on: Switches }) => (
  <div className="mt-8 grid gap-6 md:grid-cols-[repeat(auto-fit,minmax(17rem,1fr))]">{ITEMS.filter(([, , , k]) => !k || (k === "no-radio" ? !on.radio : on[k])).map(([Pic, t, x]) => <article key={t} className="overflow-hidden rounded-[22px] bg-white"><Pic /><div className="p-5"><h3 className="display text-3xl">{t}</h3><p className="mt-2 text-ink-2">{x}</p></div></article>)}</div>
);
