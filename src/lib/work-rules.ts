// When a helper is willing to work. No database access, so it can be unit tested and used on screens.
import type { Slot } from "./dispatch-rules";
import { istClock, istDate } from "./format";

export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export interface Hours { workDays: string; workFrom: number; workTo: number; week?: string | null }
export interface Leave { fromDay: string; toDay: string }
export const ALL_DAY = 1440;
export const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** The stretches of time behind the slots someone chose. */
export const weekOf = (week: string) => week.split(",").map((x) => { const [day, from, to] = x.split(/[:-]/).map(Number); return { day, from, to }; });
export const hoursText = (h: Hours) => h.week ? DAYS.flatMap((d, i) => { const w = weekOf(h.week!).filter((x) => x.day === i); return w.length ? [`${d} ${w.map((x) => `${clock(x.from)} to ${clock(x.to)}`).join(" and ")}`] : []; }).join(", ") : `${h.workDays.split(",").map((d) => DAYS[Number(d)]).join(", ")}, ${h.workFrom === 0 && h.workTo === ALL_DAY ? "any time" : `${clock(h.workFrom)} to ${clock(h.workTo)}`}`;

/** True when the whole visit falls inside the days and hours a helper chose, and not on their leave. */
export function worksAt(h: Hours, leave: Leave[], slot: Slot) {
  const day = istDate(slot.scheduledAt), at = istClock(slot.scheduledAt), from = at.getUTCHours() * 60 + at.getUTCMinutes();
  if (leave.some((l) => l.fromDay <= day && day <= l.toDay)) return false;
  if (!h.workDays.split(",").includes(String(at.getUTCDay()))) return false;
  if (h.week) return weekOf(h.week).some((w) => w.day === at.getUTCDay() && from >= w.from && from + slot.durationMin <= w.to);
  return from >= h.workFrom && (h.workTo >= ALL_DAY || from + slot.durationMin <= h.workTo);
}

export const PAPERS = {
  PHOTO: { name: "A clear photo of your face", help: "Families see this, so they know who is at the door." },
  IDENTITY: { name: "One photo ID", help: "Voter ID, driving licence, passport, or a masked Aadhaar that shows only the last four digits. Please do not send a full Aadhaar number." },
  POLICE: { name: "Police clearance certificate", help: "From your local police station or the Passport Seva website. It must be less than one year old." },
  TRAINING: { name: "Training certificate", help: "First Aid and CPR for club hosts, nursing or allied-health training for care companions, registration for nurses and physiotherapists." },
} as const;
export type PaperKind = keyof typeof PAPERS;
export const PAPER_KINDS = Object.keys(PAPERS) as [PaperKind, ...PaperKind[]];
export const POLICE_DAYS = 365;

type Police = { policeVerified: boolean; policeVerifiedAt: Date | null; policeExpiresAt: Date | null };
/** The day a police check runs out: the date on the certificate, or a year after we checked it. */
export const policeUntil = (c: Police) => c.policeExpiresAt ?? (c.policeVerifiedAt ? new Date(c.policeVerifiedAt.getTime() + POLICE_DAYS * 86400_000) : null);
/** Nobody is sent to a home once their police check has run out by the day of the visit. */
export const policeOk = (c: Police, on = new Date()) => c.policeVerified && (policeUntil(c)?.getTime() ?? 0) > on.getTime();
export const policeSoon = (c: Police, now = new Date()) => policeOk(c, now) && !policeOk(c, new Date(now.getTime() + 30 * 86400_000));

/** Bank details are checked for shape only. The first payment shows whether they are right. */
export const isUpi = (s: string) => /^[\w.-]{2,60}@[a-zA-Z]{2,30}$/.test(s);
export const isIfsc = (s: string) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(s);
export const isAccount = (s: string) => /^\d{9,18}$/.test(s);
