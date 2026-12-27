// Complaints and questions: when the answer is due. No database access, so it can be unit tested.
import { fmtDay, fmtTime, istClock, istDate } from "./format";

export const CASE_TOPICS = ["A visit went wrong", "Someone came late or did not come", "A bill or refund", "I feel unsafe or was treated badly", "The app does not work", "Something else"] as const;
export const HELPER_TOPICS = ["A visit went wrong", "I need a visit moved", "My pay", "I feel unsafe or was treated badly", "My papers or checks", "The app does not work", "Something else"] as const;
export const URGENT_TOPIC = "I feel unsafe or was treated badly";

/** Raised before five in the evening: answered by eight the same day. Later: by eleven the next morning. Someone who feels unsafe: within an hour, always. */
export function replyBy(now: Date, topic: string) {
  if (topic === URGENT_TOPIC) return new Date(now.getTime() + 3600_000);
  const late = istClock(now).getUTCHours() >= 17;
  return new Date(`${istDate(new Date(now.getTime() + (late ? 86400_000 : 0)))}T${late ? "11:00" : "20:00"}:00+05:30`);
}
export const dueText = (d: Date) => `${fmtDay(d)}, ${fmtTime(d)}`;
