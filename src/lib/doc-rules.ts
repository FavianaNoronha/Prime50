// The kinds of paper a family keeps, and when each needs attention. No database access, so it can be unit tested.
import { istDate } from "./format";

export const DOC_TYPES = {
  PRESCRIPTION: { name: "Prescription", emergency: false },
  LAB_REPORT: { name: "Lab report", emergency: false },
  SCAN: { name: "Scan or X-ray", emergency: false },
  DISCHARGE: { name: "Discharge summary", emergency: true },
  INSURANCE: { name: "Health insurance", emergency: true },
  HOSPITAL_LIST: { name: "Hospital list", emergency: true },
  CONSENT: { name: "Signed consent", emergency: true },
  ID: { name: "ID card (masked)", emergency: false },
  BILL: { name: "Bill or receipt", emergency: false },
  PENSION_BANK: { name: "Pension or bank paper", emergency: false },
  PROPERTY_LEGAL: { name: "Property or legal paper", emergency: false },
  OTHER: { name: "Something else", emergency: false },
} as const;
export type DocType = keyof typeof DOC_TYPES;
export const DOC_KEYS = Object.keys(DOC_TYPES) as [DocType, ...DocType[]];
export const docName = (t: string) => (t in DOC_TYPES ? DOC_TYPES[t as DocType].name : "Document");

/** What most families need within reach. */
export const ESSENTIALS: DocType[] = ["INSURANCE", "PRESCRIPTION", "ID"];
/** Days before a document runs out when we remind the family. */
export const REMIND_AT = [30, 7, 0];

export const daysTo = (day: string, today = istDate()) => Math.round((Date.parse(day) - Date.parse(today)) / 86400_000);
export function expiry(expiresOn: string | null, today = istDate()): { state: "none" | "ok" | "soon" | "expired"; days: number } {
  if (!expiresOn) return { state: "none", days: Infinity };
  const days = daysTo(expiresOn, today);
  return { state: days < 0 ? "expired" : days <= REMIND_AT[0] ? "soon" : "ok", days };
}
/** The one reminder that is due now. Only the closest, so adding a paper that runs out tomorrow sends one message, not two. */
export function reminderDue(expiresOn: string, today = istDate()): number | null {
  const days = daysTo(expiresOn, today);
  if (days < -7) return null; // long gone: the page shows it, no need to message
  const due = REMIND_AT.filter((r) => days <= r);
  return due.length ? due[due.length - 1] : null;
}

/** An Aadhaar number written out in full. We ask people to send the masked version. */
export const hasFullId = (text: string) => /(?<!\d)[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}(?!\d)/.test(text);
export const maskIds = (text: string) => text.replace(/(?<!\d)[2-9]\d{3}[ -]?\d{4}[ -]?(\d{4})(?!\d)/g, "XXXX XXXX $1");
