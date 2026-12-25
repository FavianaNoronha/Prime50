// The missed-chai ladder, in minutes after midnight IST. No database access, so it can be unit tested.
export const CHAI_LADDER = [
  { step: "NUDGE", at: 11 * 60 + 5, what: "Reminder sent to the member" },
  { step: "OPS", at: 11 * 60 + 30, what: "Our team was asked to call" },
  { step: "FAMILY", at: 11 * 60 + 45, what: "Family told" },
] as const;
export type Rung = (typeof CHAI_LADDER)[number]["step"];
const GAP_MIN = 10;

/** The next step that is due. Steps never bunch up, so a server that was asleep does not send all three at once. */
export function nextRung(minutes: number, done: string[], sinceLast: number | null): Rung | null {
  const next = CHAI_LADDER.find((r) => !done.includes(r.step));
  if (!next || minutes < next.at || (sinceLast !== null && sinceLast < GAP_MIN)) return null;
  return next.step;
}
