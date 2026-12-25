// Reads dates and times out of everyday speech, in IST. English plus common Hindi, Kannada and Telugu words.
import { istClock } from "../format";

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => d.toISOString().slice(0, 10);

export function parseDate(text: string, now = new Date()): string | null {
  const t = text.toLowerCase();
  const today = istClock(now);
  const plus = (n: number) => ymd(new Date(today.getTime() + n * 86400_000));
  if (/day after tomorrow|\bparso+n?\b|\bnadiddu\b|\bellundi\b/.test(t)) return plus(2);
  if (/\btomorrow\b|\btmrw\b|\btmw\b|\bkal\b|\bnaale\b|\bnale\b|\brepu\b|\bfalya\b|\bfalyam\b|कल|ನಾಳೆ|రేపు/.test(t)) return plus(1);
  if (/\btoday\b|\btonight\b|\baaj\b|\bivattu\b|\beeroju\b|\baaz\b|आज|ಇವತ್ತು|ఈరోజు/.test(t)) return plus(0);
  const inDays = t.match(/\bin (\d{1,2}|a|one|two|three) (day|week)s?\b/);
  if (inDays) {
    const n = { a: 1, one: 1, two: 2, three: 3 }[inDays[1]] ?? Number(inDays[1]);
    return plus(n * (inDays[2] === "week" ? 7 : 1));
  }
  const named = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTHS.join("|")})[a-z]*|\\b(${MONTHS.join("|")})[a-z]*\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`));
  const numeric = t.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/);
  const iso = t.match(/\b(20\d\d)-(\d\d)-(\d\d)\b/);
  if (iso) return iso[0];
  let day = 0, month = -1;
  if (named) {
    day = Number(named[1] ?? named[4]);
    month = MONTHS.indexOf((named[2] ?? named[3]).slice(0, 3));
  } else if (numeric) {
    day = Number(numeric[1]);
    month = Number(numeric[2]) - 1; // Indian order: day first
  }
  if (month >= 0 && month < 12 && day >= 1 && day <= 31) {
    const make = (y: number) => new Date(Date.UTC(y, month, day));
    let d = make(today.getUTCFullYear());
    if (ymd(d) < ymd(today)) d = make(today.getUTCFullYear() + 1);
    return d.getUTCMonth() === month ? ymd(d) : null;
  }
  const wd = DAYS.findIndex((d) => new RegExp(`\\b${d.slice(0, 3)}(${d.slice(3)})?\\b`).test(t));
  if (wd >= 0) return plus((wd - today.getUTCDay() + 7) % 7 || 7);
  return null;
}

/** Returns HH:MM, and whether it was guessed from a word like "morning". */
export function parseTime(text: string): { time: string; guessed: boolean } | null {
  const t = text.toLowerCase();
  const evening = /evening|night|\bpm\b|p\.m|shaam|sham\b/.test(t);
  const afternoon = /afternoon|dopahar/.test(t);
  const m =
    t.match(/\b(\d{1,2})(?::|\.)?(\d{2})?\s*(a\.?m\.?|p\.?m\.?)(?=\W|$)/) ??
    t.match(/\b(?:at|by|around)\s+(\d{1,2})(?::(\d{2}))?(?!\s*(?:day|week|year|st|nd|rd|th|\d|[/-]))\b/) ??
    t.match(/\b(\d{1,2})(?::(\d{2}))?\s*(?:o'?clock|baje|gante|gantalaku)/) ??
    t.match(/\b(\d{1,2}):(\d{2})\b/);
  if (m) {
    let h = Number(m[1]);
    const min = Number(m[2] ?? 0);
    const suffix = m[3]?.replace(/\./g, "");
    if (h > 23 || min > 59) return null;
    if (suffix === "pm" && h < 12) h += 12;
    else if (suffix === "am" && h === 12) h = 0;
    else if (!suffix && h < 12 && (evening || afternoon || h < 7)) h += 12; // "at 4" means the afternoon
    return { time: `${pad(h)}:${pad(min)}`, guessed: false };
  }
  if (/\bnoon\b/.test(t)) return { time: "12:00", guessed: false };
  if (/morning|subah|beligge|sakali/.test(t)) return { time: "10:00", guessed: true };
  if (afternoon) return { time: "14:00", guessed: true };
  if (/evening|shaam/.test(t)) return { time: "17:00", guessed: true };
  return null;
}
