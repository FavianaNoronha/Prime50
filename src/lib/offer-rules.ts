// How long a companion has to answer a job request. No database access, so it can be unit tested.
import { istClock } from "./format";

const MIN = 60_000;
export const ANSWER_MIN = 15;
export const URGENT_ANSWER_MIN = 3;
/** A visit this close is urgent. */
export const URGENT_WITHIN_HOURS = 6;
const QUIET_FROM = 21 * 60, QUIET_TO = 7 * 60 + 30;

/**
 * 15 minutes, or 3 when the visit is close. A request that arrives at night for a later day waits until 7:45 in the morning,
 * so families abroad can book at any hour without every companion losing the job in their sleep.
 */
export function answerBy(now: Date, scheduledAt: Date) {
  if (scheduledAt.getTime() - now.getTime() < URGENT_WITHIN_HOURS * 60 * MIN) return new Date(now.getTime() + URGENT_ANSWER_MIN * MIN);
  const c = istClock(now), m = c.getUTCHours() * 60 + c.getUTCMinutes();
  const wait = m >= QUIET_FROM ? 24 * 60 - m + QUIET_TO : m < QUIET_TO ? QUIET_TO - m : 0;
  const by = new Date(now.getTime() + (wait + ANSWER_MIN) * MIN);
  // Even at night there must be time left to ask someone else.
  const latest = new Date(scheduledAt.getTime() - 3 * 60 * MIN);
  return by < latest ? by : latest;
}
