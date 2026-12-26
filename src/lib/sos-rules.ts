// When an SOS nobody has answered is raised again. No database access, so it can be unit tested.
/** Minutes after the button was pressed. */
export const SOS_NUDGES = [2, 4, 6, 10, 15, 20, 30, 45, 60];
/** The family hears that nobody has answered at the first of these, and again after ten minutes. */
export const TELL_FAMILY = [2, 10];
/** A press this soon after the last one is the same press sent twice, for example after a weak signal. */
export const SAME_PRESS_MS = 60_000;

export const waited = (pressed: Date, now: Date) => Math.floor((now.getTime() - pressed.getTime()) / 60_000);
/** How many nudges should have gone out by now, or null when none is due. After an outage only one is sent, not all that were missed. */
export function sosNudge(pressed: Date, sent: number, now: Date) {
  const due = SOS_NUDGES.filter((m) => waited(pressed, now) >= m).length;
  return due > sent ? due : null;
}
/** True when these nudges pass a moment the family should hear about. */
export const familyHears = (from: number, to: number) => SOS_NUDGES.slice(from, to).some((m) => TELL_FAMILY.includes(m));
