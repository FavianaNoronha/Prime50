// All visits happen in India, so every time is entered and shown in IST wherever the payer lives.
const TZ = "Asia/Kolkata";
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: TZ, ...o });
type D = Date | string;

export const fmtDate = (d: D) => fmt({ day: "numeric", month: "short", year: "numeric" }).format(new Date(d));
export const fmtDay = (d: D) => fmt({ weekday: "short", day: "numeric", month: "short" }).format(new Date(d));
export const fmtDayLong = (d: D) => fmt({ weekday: "long", day: "numeric", month: "long" }).format(new Date(d));
export const fmtTime = (d: D) =>
  fmt({ hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(d)).toUpperCase().replace(/\u202f/g, " ");
export const fmtDateTime = (d: D) => `${fmtDay(d)}, ${fmtTime(d)} IST`;

export const money = (amount: number, currency: string) =>
  currency === "USD" ? `$${amount.toLocaleString("en-US")}` : `₹${amount.toLocaleString("en-IN")}`;

const IST_MS = 5.5 * 3600_000;
/** A Date whose UTC fields read as the IST wall clock. */
export const istClock = (d: Date = new Date()) => new Date(d.getTime() + IST_MS);
/** YYYY-MM-DD in IST. */
export const istDate = (d: Date = new Date()) => istClock(d).toISOString().slice(0, 10);
/** "2026-01-31" + "10:30" read as IST. */
export const fromIst = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);
/** Start of the IST day that contains d, plus an offset in days. */
export const istDayStart = (offset = 0, d: Date = new Date()) =>
  new Date(fromIst(istDate(d), "00:00").getTime() + offset * 86400_000);

export const firstName = (n: string) => {
  const parts = n.replace(/^(col\.?|dr\.?|mr\.?|mrs\.?|ms\.?|capt\.?)\s*(\(retd\.?\))?\s*/i, "").split(/\s+/);
  return parts[0] || n;
};
export const initials = (n: string) =>
  n.replace(/\(.*?\)|\b(col|dr|mr|mrs|ms)\.?\s/gi, "").trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
export const list = (s?: string | null) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : []);
export function parseJson<T>(s: string | null | undefined, fallback: T): T {
  try {
    return s ? (JSON.parse(s) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function ageOn(dob: Date, now = new Date()) {
  const before = now.getMonth() < dob.getUTCMonth() || (now.getMonth() === dob.getUTCMonth() && now.getDate() < dob.getUTCDate());
  return now.getFullYear() - dob.getUTCFullYear() - (before ? 1 : 0);
}
