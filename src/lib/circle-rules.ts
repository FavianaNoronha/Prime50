// What an invited relative may see. No database access, so it can be unit tested.
export const CAN = {
  seeVisits: { label: "Visits and calendar", what: "When visits are, where, and who goes along" },
  seeHealth: { label: "Health", what: "Medicines, readings and visit reports" },
  seeDocuments: { label: "Documents", what: "Every paper in Documents" },
  seeSpending: { label: "Spending", what: "What was bought on visits, with receipts" },
  getAlerts: { label: "Safety alerts", what: "SOS, a missed chai button and missed medicines" },
} as const;
export type Can = keyof typeof CAN;
export const CAN_KEYS = Object.keys(CAN) as [Can, ...Can[]];
export type Rights = Record<Can, boolean>;
export const ALL_RIGHTS: Rights = { seeVisits: true, seeHealth: true, seeDocuments: true, seeSpending: true, getAlerts: true };

export const INVITE_DAYS = 7;
export const MAX_CIRCLE = 10;

export interface CalendarItem { day: string; time?: string; title: string; detail?: string; kind: "VISIT" | "TASK" | "PAPER"; href?: string }
/** Everything with a date, in order, grouped by day. */
export function byDay(items: CalendarItem[]) {
  const days = new Map<string, CalendarItem[]>();
  for (const i of [...items].sort((a, b) => `${a.day}${a.time ?? "99"}`.localeCompare(`${b.day}${b.time ?? "99"}`))) days.set(i.day, [...(days.get(i.day) ?? []), i]);
  return [...days];
}
